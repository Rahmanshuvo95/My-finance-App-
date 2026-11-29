-- Standalone, additive release migration. Apply only after the preview is approved.
begin;
create schema if not exists ift_private;
alter table public.transactions add column if not exists client_request_id uuid;
alter table public.transactions add column if not exists external_reference text;
alter table public.transactions add column if not exists reference_source text;
alter table public.transactions add column if not exists reliable_reference boolean not null default false;
alter table public.transactions add column if not exists reversal_of uuid references public.transactions(id) deferrable initially immediate;
alter table public.transactions add column if not exists goal_id uuid;
create unique index if not exists ift_tx_request_unique on public.transactions(user_id,client_request_id) where client_request_id is not null;
create unique index if not exists ift_tx_reliable_reference on public.transactions(user_id,account_id,reference_source,external_reference) where reliable_reference and external_reference is not null;
create index if not exists ift_tx_reversal_idx on public.transactions(reversal_of) where reversal_of is not null;
create table public.ift_preferences(user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,data jsonb not null default '{}'::jsonb,updated_at timestamptz not null default now());
create table public.ift_items(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,kind text not null check(kind in ('budget','goal','commitment','recurring','statement','emi','loan_due','template','parser')),data jsonb not null,status text not null default 'active' check(status in ('active','paused','completed','skipped','archived')),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.ift_occurrences(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,rule_id uuid not null references public.ift_items(id) on delete cascade,occurrence_date date not null,snapshot jsonb not null,status text not null default 'pending' check(status in ('pending','completed','skipped')),paused_by_rule boolean not null default false,transaction_id uuid references public.transactions(id) on delete set null,created_at timestamptz not null default now(),unique(user_id,rule_id,occurrence_date));
create table public.ift_requests(user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,request_id uuid not null,payload_hash text not null,transaction_ids uuid[] not null,created_at timestamptz not null default now(),primary key(user_id,request_id));
alter table public.transactions add column if not exists planning_item_id uuid references public.ift_items(id) on delete set null;
alter table public.transactions add constraint ift_goal_link foreign key(goal_id) references public.ift_items(id) on delete set null;
create index ift_tx_plan_idx on public.transactions(planning_item_id);
grant delete on public.transactions to authenticated;
create index ift_items_owner_kind on public.ift_items(user_id,kind);
create unique index ift_budget_unique on public.ift_items(user_id,(data->>'month'),(data->>'category')) where kind='budget' and status='active';
create unique index ift_statement_unique on public.ift_items(user_id,(data->>'account_id'),(data->>'statement_date')) where kind='statement' and status='active';
create index ift_occurrences_owner_date on public.ift_occurrences(user_id,occurrence_date);
create index ift_occurrences_transaction_idx on public.ift_occurrences(transaction_id);
do $$ declare t text;begin foreach t in array array['ift_preferences','ift_items','ift_occurrences','ift_requests'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('create policy "Own planning records" on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
 execute format('create policy "PIN unlocked planning records" on public.%I as restrictive for all to authenticated using((select ift_private.pin_access())) with check((select ift_private.pin_access()))',t);
 end loop;end $$;
revoke update,delete on public.ift_requests from authenticated;

create or replace function ift_private.ift_amount(d jsonb,k text,optional boolean default false) returns numeric language plpgsql immutable set search_path='' as $$declare v text:=d->>k;begin
 if v is null or v='' then if optional then return null;else raise exception 'Missing amount: %',k;end if;end if;
 if v !~ '^\d+(\.\d{1,2})?$' or length(v)>17 or v::numeric>999999999999.99 then raise exception 'Invalid amount: %',k;end if;return v::numeric;
end $$;
create or replace function ift_private.ift_date(d jsonb,k text,optional boolean default false) returns date language plpgsql immutable set search_path='' as $$declare v text:=d->>k;begin
 if v is null or v='' then if optional then return null;else raise exception 'Missing date: %',k;end if;end if;
 if v !~ '^\d{4}-\d{2}-\d{2}$' or to_char(v::date,'YYYY-MM-DD')<>v then raise exception 'Invalid calendar date';end if;return v::date;
end $$;
create or replace function ift_private.ift_loan_meta(note text) returns jsonb language plpgsql immutable set search_path='' as $$begin
 if left(coalesce(note,''),12)<>'[IFT-LOAN:1]' then return null;end if;
 return split_part(substr(note,13),E'\n',1)::jsonb;
 exception when others then return null;
end $$;
create or replace function ift_private.ift_balance(u uuid,a uuid) returns numeric language sql stable security invoker set search_path='' as $$
 select coalesce((select opening_balance from public.accounts where id=a and user_id=u),0)+coalesce(sum(case when ift_private.ift_loan_meta(note)->>'action'='allocate' or type='transfer' and transfer_account_id is null then 0 when account_id=a then case when type='income' then amount else -amount end when transfer_account_id=a then amount else 0 end),0) from public.transactions where user_id=u and (account_id=a or transfer_account_id=a)
$$;
create or replace function ift_private.ift_validate_plan() returns trigger language plpgsql security invoker set search_path='' as $$
declare d jsonb:=new.data;a uuid;k text;balance numeric;allocated numeric;amount numeric;total numeric;w jsonb;
begin
 if jsonb_typeof(d)<>'object' or octet_length(d::text)>16000 or d ?| array['raw_sms','password','pin','biometric'] then raise exception 'Invalid planning details';end if;
 if tg_op='UPDATE' then
  if new.user_id<>old.user_id then raise exception 'Ownership cannot change';end if;
  if tg_table_name='ift_items' then if new.id<>old.id or new.kind<>old.kind then raise exception 'Plan identity cannot change';end if;end if;
 end if;
 new.updated_at:=now();
 if tg_table_name='ift_preferences' then
  foreach k in array array['reserve_target','monthly_net_income','monthly_debt_payments','essential_monthly_amount'] loop perform ift_private.ift_amount(d,k,true);end loop;
  if d ? 'horizon_days' and (d->>'horizon_days')::integer not in(7,30,60,90) then raise exception 'Choose 7, 30, 60 or 90 days';end if;
  if d ? 'history_start_date' then perform ift_private.ift_date(d,'history_start_date',true);end if;
  if d ? 'budget_warning' and (d->>'budget_warning')::numeric not between 1 and 100 then raise exception 'Invalid budget warning threshold';end if;
  if d ? 'savings_target_rate' and (d->>'savings_target_rate')::numeric not between 1 and 100 then raise exception 'Invalid savings target';end if;
  if d ? 'reserve_months' and (d->>'reserve_months')::numeric not between .1 and 24 then raise exception 'Invalid reserve coverage target';end if;
  if d ? 'debt_ratio_limit' and (d->>'debt_ratio_limit')::numeric not between .01 and 1 then raise exception 'Invalid debt ratio limit';end if;
  if d ? 'weights' then w:=d->'weights';select sum(value::numeric) into total from jsonb_each_text(w);if total<>100 or (select count(*) from jsonb_each_text(w))<>5 or not w ?& array['cashflow','debt','savings','reserve','budget'] or exists(select 1 from jsonb_each_text(w) where value::numeric<0) then raise exception 'Score weights must sum to 100';end if;end if;
  return new;
 end if;
 if length(coalesce(d->>'name','')) not between 1 and 100 then raise exception 'Enter a plan name';end if;
 foreach k in array array['account_id','transfer_account_id','cash_id'] loop if nullif(d->>k,'') is not null then a:=(d->>k)::uuid;if not exists(select 1 from public.accounts where id=a and user_id=new.user_id) then raise exception 'Choose your own account';end if;end if;end loop;
 if new.kind not in('parser','emi') then amount:=ift_private.ift_amount(d,'amount');if amount<=0 then raise exception 'Amount must be positive';end if;end if;
 if new.kind in('recurring','template','statement','emi','loan_due','goal') and nullif(d->>'account_id','') is null then raise exception 'Choose an account';end if;
 if new.kind='budget' then if d->>'month' !~ '^\d{4}-(0[1-9]|1[0-2])$' or length(coalesce(d->>'category','')) not between 1 and 80 then raise exception 'Choose a budget month and category';end if;end if;
 if new.kind='goal' then
  a:=(d->>'account_id')::uuid;if not exists(select 1 from public.accounts where id=a and user_id=new.user_id and type='savings') then raise exception 'Choose a savings account';end if;
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text||a::text,0));perform ift_private.ift_date(d,'due_date',true);
  allocated:=coalesce(ift_private.ift_amount(d,'allocated_amount',true),0);
  select coalesce(sum((data->>'allocated_amount')::numeric),0) into total from public.ift_items where user_id=new.user_id and kind='goal' and status='active' and id<>new.id and data->>'account_id'=a::text;
  balance:=ift_private.ift_balance(new.user_id,a);
  if new.status='active' and allocated+total>greatest(balance,0) then raise exception 'Goal allocations exceed this savings balance';end if;
 end if;
 if new.kind in('commitment','statement','loan_due') then perform ift_private.ift_date(d,'due_date');end if;
 if new.kind='statement' then
  if not exists(select 1 from public.accounts where id=(d->>'account_id')::uuid and user_id=new.user_id and type='credit_card') then raise exception 'Choose a credit card';end if;
  if ift_private.ift_date(d,'statement_date')>ift_private.ift_date(d,'due_date') then raise exception 'Due date precedes statement';end if;
  if ift_private.ift_date(d,'period_start',true)>ift_private.ift_date(d,'statement_date') then raise exception 'Statement period is invalid';end if;
  if coalesce(ift_private.ift_amount(d,'minimum_due',true),0)>amount then raise exception 'Minimum due exceeds statement amount';end if;
 end if;
 if new.kind in('recurring','emi') then
  if d->>'frequency' not in('daily','weekly','monthly','yearly') then raise exception 'Choose a recurrence frequency';end if;
  perform ift_private.ift_date(d,'start_date');if ift_private.ift_date(d,'end_date',true)<ift_private.ift_date(d,'start_date') then raise exception 'End date precedes start';end if;
 end if;
 if new.kind='emi' then
  if not coalesce((d->>'terms_confirmed')::boolean,false) then raise exception 'Confirm installment terms';end if;
  if ift_private.ift_amount(d,'principal_amount')<=0 then raise exception 'Principal must be positive';end if;
  perform ift_private.ift_amount(d,'interest_amount');perform ift_private.ift_amount(d,'fee_amount');
  if not exists(select 1 from public.accounts where id=(d->>'account_id')::uuid and user_id=new.user_id and type in('loan','credit_card')) then raise exception 'Choose a loan or credit card';end if;
 end if;
 if new.kind='loan_due' and not exists(select 1 from public.accounts where id=(d->>'account_id')::uuid and user_id=new.user_id and type in('loan','receivable')) then raise exception 'Choose a loan account';end if;
 if new.kind in('recurring','template','commitment') and d->>'type' not in('income','expense','transfer') then raise exception 'Choose a transaction type';end if;
 if d ? 'statement_id' and nullif(d->>'statement_id','') is not null and not exists(select 1 from public.ift_items where id=(d->>'statement_id')::uuid and user_id=new.user_id and kind='statement' and data->>'account_id'=d->>'account_id') then raise exception 'Choose a matching statement';end if;
 return new;
end $$;
create trigger ift_plan_preferences before insert or update on public.ift_preferences for each row execute function ift_private.ift_validate_plan();
create trigger ift_plan_items before insert or update on public.ift_items for each row execute function ift_private.ift_validate_plan();

create or replace function ift_private.ift_guard_ledger() returns trigger language plpgsql security invoker set search_path='' as $$
declare original public.transactions%rowtype;total numeric;meta jsonb;a uuid;plan public.ift_items%rowtype;
begin
 if tg_op='UPDATE' and (new.user_id<>old.user_id or new.id<>old.id or new.created_at is distinct from old.created_at) then raise exception 'Transaction identity and creation time cannot change';end if;
 if tg_op='INSERT' then new.created_at:=now();end if;
 if new.amount<=0 or new.amount in('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric) or new.amount>999999999999.99 or round(new.amount,2)<>new.amount then raise exception 'Use a positive amount with two decimal places';end if;
 if length(coalesce(new.note,''))>900 or length(coalesce(new.category,''))>100 then raise exception 'Transaction details are too long';end if;
 new.external_reference:=nullif(upper(trim(new.external_reference)),'');new.reference_source:=nullif(lower(trim(new.reference_source)),'');
 if new.reliable_reference and (length(coalesce(new.external_reference,'')) not between 5 and 64 or new.reference_source not in('bkash','nagad','rocket','city','sebl')) then raise exception 'A reliable reference needs a reviewed provider and transaction ID';end if;
 if exists(select 1 from public.accounts where user_id=new.user_id and id in(new.account_id,new.transfer_account_id) and type in('loan','receivable')) then
  meta:=ift_private.ift_loan_meta(new.note);
  if meta is null or length(trim(coalesce(meta->>'person',''))) not between 1 and 80 or not exists(select 1 from public.accounts where user_id=new.user_id and id=(meta->>'loanId')::uuid and id in(new.account_id,new.transfer_account_id) and type in('loan','receivable')) then raise exception 'Use the loan ledger and identify a person';end if;
  if meta->>'action' not in('lend','collect','borrow','repay','opening','allocate') then raise exception 'Invalid loan action';end if;
  if meta->>'action' in('opening','allocate') then
   if new.transfer_account_id is not null or new.account_id::text<>meta->>'loanId' or not exists(select 1 from public.accounts where id=new.account_id and ((type='receivable' and new.type='income') or (type='loan' and new.type='expense'))) then raise exception 'Invalid previous loan balance';end if;
  else
   if new.type<>'transfer' or not exists(select 1 from public.accounts where user_id=new.user_id and id=case when new.account_id::text=meta->>'loanId' then new.transfer_account_id else new.account_id end and type in('cash','bank','mobile_banking')) then raise exception 'Loan principal requires a transfer to or from a liquid account';end if;
   if not exists(select 1 from public.accounts where user_id=new.user_id and id=(meta->>'loanId')::uuid and ((type='receivable' and ((meta->>'action'='lend' and id=new.transfer_account_id) or (meta->>'action'='collect' and id=new.account_id))) or (type='loan' and ((meta->>'action'='borrow' and id=new.account_id) or (meta->>'action'='repay' and id=new.transfer_account_id))))) then raise exception 'Loan movement direction does not match the action';end if;
  end if;
 end if;
 if new.reversal_of is not null then
  select * into original from public.transactions where id=new.reversal_of and user_id=new.user_id for update;
  if not found or original.reversal_of is not null or ift_private.ift_loan_meta(original.note) is not null then raise exception 'Choose an original, non-loan transaction';end if;
  if original.type='transfer' then if new.type<>'transfer' or new.account_id<>original.transfer_account_id or new.transfer_account_id<>original.account_id then raise exception 'A reversal must reverse both transfer accounts';end if;
  elsif new.account_id<>original.account_id or new.type<>(case when original.type='expense' then 'income' else 'expense' end) then raise exception 'Refund direction must reverse the original transaction';end if;
  select coalesce(sum(amount),0) into total from public.transactions where reversal_of=original.id and id<>new.id;
  if total+new.amount>original.amount then raise exception 'Refund exceeds the unreversed amount';end if;
 end if;
 select coalesce(sum(amount),0) into total from public.transactions where reversal_of=new.id;
 if total>new.amount then raise exception 'Original amount cannot be lower than its refunds';end if;
 if total>0 and tg_op='UPDATE' then if new.type<>old.type or new.account_id<>old.account_id or new.transfer_account_id is distinct from old.transfer_account_id then raise exception 'Remove or correct linked refunds before changing the original accounts or type';end if;end if;
 if new.goal_id is not null and not exists(select 1 from public.ift_items where id=new.goal_id and user_id=new.user_id and kind='goal' and data->>'account_id'=new.transfer_account_id::text) then raise exception 'Choose your own matching savings goal';end if;
 if new.planning_item_id is not null then
  select * into plan from public.ift_items where id=new.planning_item_id and user_id=new.user_id for update;
  if not found or plan.kind not in('commitment','loan_due') or plan.status<>'active' then raise exception 'Choose an active obligation you own';end if;
  select coalesce(sum(amount),0) into total from public.transactions where planning_item_id=plan.id and id<>new.id;
  if total+new.amount>ift_private.ift_amount(plan.data,'amount') then raise exception 'Payment exceeds the remaining planned obligation';end if;
  if plan.kind='commitment' and new.type<>plan.data->>'type' then raise exception 'Payment type differs from this commitment';end if;
  if plan.kind='loan_due' and (ift_private.ift_loan_meta(new.note)->>'loanId' is distinct from plan.data->>'account_id' or lower(ift_private.ift_loan_meta(new.note)->>'person') is distinct from lower(plan.data->>'person')) then raise exception 'This loan reminder belongs to another person or loan';end if;
 end if;
 return new;
end $$;
create trigger ift_guard_ledger before insert or update on public.transactions for each row execute function ift_private.ift_guard_ledger();
create or replace function ift_private.ift_unlink_deleted_tx() returns trigger language plpgsql security invoker set search_path='' as $$declare previous_context text:=current_setting('ift.deleting_transaction',true);begin
 if current_setting('ift.verified_reset',true)='yes' then return old;end if;
 perform set_config('ift.deleting_transaction',old.id::text,true);
 update public.ift_occurrences set status='skipped',transaction_id=null where user_id=old.user_id and transaction_id=old.id;
 if old.goal_id is not null then update public.ift_items set data=jsonb_set(data,'{allocated_amount}',to_jsonb(greatest(0,coalesce(ift_private.ift_amount(data,'allocated_amount',true),0)-old.amount))) where user_id=old.user_id and id=old.goal_id and kind='goal';end if;
 perform set_config('ift.deleting_transaction',coalesce(previous_context,''),true);return old;
end $$;
create trigger ift_unlink_deleted_tx before delete on public.transactions for each row execute function ift_private.ift_unlink_deleted_tx();

create or replace function ift_private.ift_check_ledger() returns trigger language plpgsql security invoker set search_path='' as $$
declare u uuid;a uuid;allocated numeric;person_balance numeric;meta jsonb;row_data public.transactions%rowtype;
begin
 if current_setting('ift.verified_reset',true)='yes' then return null;end if;
 row_data:=case when tg_op='DELETE' then old else new end;u:=row_data.user_id;
 for a in select id from public.accounts where user_id=u and type='savings' and id in(row_data.account_id,row_data.transfer_account_id) loop
  perform pg_advisory_xact_lock(hashtextextended(u::text||a::text,0));select coalesce(sum((data->>'allocated_amount')::numeric),0) into allocated from public.ift_items where user_id=u and kind='goal' and status='active' and data->>'account_id'=a::text;
  if allocated>greatest(ift_private.ift_balance(u,a),0) then raise exception 'Release savings allocations before withdrawing these funds';end if;
 end loop;
 for a in select id from public.accounts where user_id=u and type in('loan','receivable') and id in(row_data.account_id,row_data.transfer_account_id) loop
  perform pg_advisory_xact_lock(hashtextextended(u::text||a::text,0));
  if exists(select 1 from public.transactions t cross join lateral (select ift_private.ift_loan_meta(t.note) m) x where t.user_id=u and x.m->>'loanId'=a::text group by lower(regexp_replace(trim(x.m->>'person'),'\s+',' ','g')) having sum(case when x.m->>'action' in('collect','repay') then -amount else amount end)<0) then raise exception 'A person cannot repay more than their outstanding loan';end if;
  select coalesce(sum(case when x.m->>'action' in('collect','repay') then -amount else amount end),0) into allocated from public.transactions t cross join lateral (select ift_private.ift_loan_meta(t.note) m) x where t.user_id=u and x.m->>'loanId'=a::text;
  if allocated>abs(ift_private.ift_balance(u,a)) then raise exception 'Person allocations exceed the aggregate loan ledger';end if;
 end loop;
 return null;
end $$;
create trigger ift_check_ledger after insert or update or delete on public.transactions for each row execute function ift_private.ift_check_ledger();
create policy "Seven day transaction deletion" on public.transactions as restrictive for delete to authenticated using(created_at>=now()-interval '7 days' or current_setting('ift.verified_reset',true)='yes');

create or replace function public.ift_post_transaction(p_payload jsonb,p_request_id uuid,p_id uuid default null) returns jsonb language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid();digest text;prior public.ift_requests%rowtype;r public.transactions%rowtype;ids uuid[];goal public.ift_items%rowtype;
begin
 if u is null or p_request_id is null then raise exception 'Sign in and retry';end if;perform ift_private.pin_access();
 perform pg_advisory_xact_lock(hashtextextended(u::text||p_request_id::text,0));digest:=encode(extensions.digest(p_payload::text||coalesce(p_id::text,''),'sha256'),'hex');
 select * into prior from public.ift_requests where user_id=u and request_id=p_request_id;
 if found then if prior.payload_hash<>digest then raise exception 'This request was already saved with different details. Refresh before retrying.';end if;return jsonb_build_object('ids',prior.transaction_ids,'replayed',true);end if;
 if p_id is null then
  insert into public.transactions(user_id,type,account_id,transfer_account_id,amount,category,note,transaction_date,client_request_id,external_reference,reference_source,reliable_reference,reversal_of,goal_id,planning_item_id)
  values(u,p_payload->>'type',(p_payload->>'account_id')::uuid,nullif(p_payload->>'transfer_account_id','')::uuid,ift_private.ift_amount(p_payload,'amount'),p_payload->>'category',p_payload->>'note',ift_private.ift_date(p_payload,'transaction_date'),p_request_id,nullif(p_payload->>'external_reference',''),nullif(p_payload->>'reference_source',''),coalesce((p_payload->>'reliable_reference')::boolean,false),nullif(p_payload->>'reversal_of','')::uuid,nullif(p_payload->>'goal_id','')::uuid,nullif(p_payload->>'planning_item_id','')::uuid) returning * into r;
 else
  update public.transactions set type=p_payload->>'type',account_id=(p_payload->>'account_id')::uuid,transfer_account_id=nullif(p_payload->>'transfer_account_id','')::uuid,amount=ift_private.ift_amount(p_payload,'amount'),category=p_payload->>'category',note=p_payload->>'note',transaction_date=ift_private.ift_date(p_payload,'transaction_date'),external_reference=nullif(p_payload->>'external_reference',''),reference_source=nullif(p_payload->>'reference_source',''),reliable_reference=coalesce((p_payload->>'reliable_reference')::boolean,false) where id=p_id and user_id=u returning * into r;
  if r.id is null then raise exception 'Transaction not found';end if;
 end if;
 ids:=array[r.id];
 if p_id is null and r.goal_id is not null then
  select * into goal from public.ift_items where id=r.goal_id and user_id=u for update;
  update public.ift_items set data=jsonb_set(data,'{allocated_amount}',to_jsonb(coalesce(ift_private.ift_amount(data,'allocated_amount',true),0)+r.amount)) where id=goal.id and user_id=u;
 end if;
 insert into public.ift_requests(user_id,request_id,payload_hash,transaction_ids)values(u,p_request_id,digest,ids);
 return jsonb_build_object('ids',ids,'replayed',false);
end $$;

-- Fresh password authentication may create a new session before its PIN grant exists.
-- This tightly scoped private reset uses that stronger proof and filters every write by auth.uid().
create or replace function ift_private.ift_reset_financial_data() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();deleted_count integer;account_count integer;begin
 if u is null or not exists(select 1 from auth.sessions where id=nullif(auth.jwt()->>'session_id','')::uuid and user_id=u and (not_after is null or not_after>now())) or not exists(select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) a where a->>'method'='password' and (a->>'timestamp')::numeric between extract(epoch from now())-300 and extract(epoch from now())+30) then raise exception 'Verify your account password again before resetting';end if;
 perform set_config('ift.verified_reset','yes',true);
 update public.ift_occurrences set status='skipped',transaction_id=null where user_id=u;
 update public.ift_items set data=jsonb_set(data,'{allocated_amount}','0'::jsonb) where user_id=u and kind='goal';
 update public.ift_items set status=case when kind in('recurring','emi') then 'paused' else 'archived' end where user_id=u and kind in('recurring','emi','statement','commitment','loan_due');
 delete from public.transactions where user_id=u;get diagnostics deleted_count=row_count;
 update public.accounts set opening_balance=0 where user_id=u;get diagnostics account_count=row_count;
 return jsonb_build_object('transactions',deleted_count,'accounts_reset',account_count);
end $$;
create or replace function public.reset_my_financial_data() returns jsonb language sql security invoker set search_path='' as $$select ift_private.ift_reset_financial_data()$$;
revoke all on function public.ift_post_transaction(jsonb,uuid,uuid),public.reset_my_financial_data() from public,anon;
grant execute on function public.ift_post_transaction(jsonb,uuid,uuid),public.reset_my_financial_data() to authenticated;
revoke all on all functions in schema ift_private from public,anon;
grant execute on function ift_private.ift_amount(jsonb,text,boolean),ift_private.ift_date(jsonb,text,boolean),ift_private.ift_loan_meta(text),ift_private.ift_balance(uuid,uuid),ift_private.ift_validate_plan(),ift_private.ift_guard_ledger(),ift_private.ift_check_ledger(),ift_private.ift_unlink_deleted_tx(),ift_private.ift_reset_financial_data() to authenticated;
notify pgrst,'reload schema';
commit;
