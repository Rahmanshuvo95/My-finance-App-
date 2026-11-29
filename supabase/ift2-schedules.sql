-- Apply after ift2.sql. Scheduler generates pending events only.
begin;
create or replace function ift_private.ift_occurrence_dates(d jsonb,p_from date,p_to date) returns setof date language plpgsql immutable set search_path='' as $$
declare start_day date:=ift_private.ift_date(d,'start_date');end_day date:=least(coalesce(ift_private.ift_date(d,'end_date',true),p_to),p_to);frequency text:=d->>'frequency';i integer;candidate date;first_month date;anchor integer:=extract(day from start_day)::integer;
begin
 if p_to<p_from or p_to-p_from>370 then raise exception 'Calendar range must be within one year';end if;
 if frequency in('monthly','yearly') then
  i:=greatest(0,((extract(year from p_from)-extract(year from start_day))*12+extract(month from p_from)-extract(month from start_day))::integer/case when frequency='yearly' then 12 else 1 end-1);
 else i:=greatest(0,(p_from-start_day)/case when frequency='weekly' then 7 else 1 end-1);end if;
 for count in 0..380 loop
  if frequency in('monthly','yearly') then
   first_month:=(date_trunc('month',start_day)+make_interval(months=>i*case when frequency='yearly' then 12 else 1 end))::date;
   candidate:=first_month+least(anchor,extract(day from first_month+interval '1 month - 1 day')::integer)-1;
  else candidate:=start_day+i*case when frequency='weekly' then 7 else 1 end;end if;
  exit when candidate>end_day;if candidate>=p_from then return next candidate;end if;i:=i+1;
 end loop;
end $$;
create or replace function ift_private.ift_guard_occurrence() returns trigger language plpgsql security invoker set search_path='' as $$declare plan public.ift_items%rowtype;begin
 select * into plan from public.ift_items where id=new.rule_id and user_id=new.user_id;
 if not found or plan.kind not in('recurring','emi') then raise exception 'Choose your own recurring rule';end if;
 if tg_op='INSERT' then
  if not exists(select 1 from ift_private.ift_occurrence_dates(plan.data,new.occurrence_date,new.occurrence_date) d where d=new.occurrence_date) then raise exception 'Date is not an occurrence of this rule';end if;
  new.snapshot:=plan.data||jsonb_build_object('kind',plan.kind);new.status:='pending';new.transaction_id:=null;
 else
  if new.rule_id<>old.rule_id or new.user_id<>old.user_id or new.occurrence_date<>old.occurrence_date or new.snapshot<>old.snapshot then raise exception 'Occurrence identity is immutable';end if;
  if old.status='completed' and (new.status<>'completed' or new.transaction_id is distinct from old.transaction_id) and coalesce(current_setting('ift.verified_reset',true),'')<>'yes' and coalesce(current_setting('ift.deleting_transaction',true),'')<>old.transaction_id::text then raise exception 'Confirmed occurrences cannot be rewound and posted again';end if;
 end if;
 if new.transaction_id is not null and not exists(select 1 from public.transactions where id=new.transaction_id and user_id=new.user_id) then raise exception 'Choose your own posted transaction';end if;
 if new.status='completed' and new.transaction_id is null then raise exception 'A completed occurrence requires a confirmed ledger transaction';end if;
 return new;
end $$;
create trigger ift_guard_occurrence before insert or update on public.ift_occurrences for each row execute function ift_private.ift_guard_occurrence();
create or replace function ift_private.ift_sync_paused_occurrences() returns trigger language plpgsql security invoker set search_path='' as $$begin
 if new.kind in('recurring','emi') and new.status is distinct from old.status then
  if new.status='paused' then update public.ift_occurrences set status='skipped',paused_by_rule=true where rule_id=new.id and user_id=new.user_id and status='pending' and occurrence_date>=(now() at time zone 'Asia/Dhaka')::date;
  elsif new.status='active' then update public.ift_occurrences set status='pending',paused_by_rule=false where rule_id=new.id and user_id=new.user_id and status='skipped' and paused_by_rule and occurrence_date>=(now() at time zone 'Asia/Dhaka')::date;end if;
 end if;return null;
end $$;
create trigger ift_sync_paused_occurrences after update on public.ift_items for each row execute function ift_private.ift_sync_paused_occurrences();
create or replace function public.ift_materialize_occurrences(p_from date default (now() at time zone 'Asia/Dhaka')::date-90,p_to date default (now() at time zone 'Asia/Dhaka')::date+90) returns integer language plpgsql security invoker set search_path='' as $$declare added integer;begin
 if auth.uid() is null then raise exception 'Sign in first';end if;perform ift_private.pin_access();
 insert into public.ift_occurrences(user_id,rule_id,occurrence_date,snapshot)
 select i.user_id,i.id,d,'{}'::jsonb from public.ift_items i cross join lateral ift_private.ift_occurrence_dates(i.data,p_from,p_to)d where i.user_id=auth.uid() and i.kind in('recurring','emi') and i.status='active' on conflict(user_id,rule_id,occurrence_date) do nothing;
 get diagnostics added=row_count;return added;
end $$;
create or replace function ift_private.ift_generate_pending_occurrences() returns integer language plpgsql security definer set search_path='' as $$declare added integer;begin
 insert into public.ift_occurrences(user_id,rule_id,occurrence_date,snapshot)
 select i.user_id,i.id,d,'{}'::jsonb from public.ift_items i cross join lateral ift_private.ift_occurrence_dates(i.data,(now() at time zone 'Asia/Dhaka')::date,(now() at time zone 'Asia/Dhaka')::date+90)d where i.kind in('recurring','emi') and i.status='active' on conflict(user_id,rule_id,occurrence_date) do nothing;
 get diagnostics added=row_count;return added;
end $$;
create or replace function public.ift_confirm_occurrence(p_id uuid,p_request_id uuid,p_posted_on date default (now() at time zone 'Asia/Dhaka')::date) returns jsonb language plpgsql security invoker set search_path='' as $$
declare event public.ift_occurrences%rowtype;plan public.ift_items%rowtype;payload jsonb;result jsonb;extra jsonb;ids uuid[];principal numeric;cost numeric;loan_note text;
begin
 if auth.uid() is null then raise exception 'Sign in first';end if;perform ift_private.pin_access();
 select * into event from public.ift_occurrences where id=p_id and user_id=auth.uid() for update;
 if not found then raise exception 'Scheduled occurrence not found';end if;
 if event.status='completed' then return jsonb_build_object('ids',array[event.transaction_id],'replayed',true);end if;
 select * into plan from public.ift_items where id=event.rule_id and user_id=auth.uid();
 if event.status='skipped' or plan.status<>'active' then raise exception 'This occurrence is skipped or paused';end if;
 if event.occurrence_date>(now() at time zone 'Asia/Dhaka')::date then raise exception 'Future entries stay planned until the occurrence date';end if;
 if p_posted_on>(now() at time zone 'Asia/Dhaka')::date then raise exception 'The actual posting date cannot be in the future';end if;
 payload:=event.snapshot||jsonb_build_object('transaction_date',p_posted_on,'note',coalesce(event.snapshot->>'note','')||' [Recurring occurrence]');
 if plan.kind='emi' then
  principal:=ift_private.ift_amount(event.snapshot,'principal_amount');
  if exists(select 1 from public.accounts where id=(event.snapshot->>'account_id')::uuid and type='loan' and user_id=auth.uid()) then
   loan_note:='[IFT-LOAN:1]'||jsonb_build_object('loanId',event.snapshot->>'account_id','person',event.snapshot->>'person','action','repay')::text||E'\nInstallment principal';
  else loan_note:='Installment principal';end if;
  payload:=jsonb_build_object('type','transfer','account_id',event.snapshot->>'cash_id','transfer_account_id',event.snapshot->>'account_id','amount',principal,'category','Transfer','note',loan_note,'transaction_date',p_posted_on);
 end if;
 result:=public.ift_post_transaction(payload,p_request_id);select array_agg(value::uuid) into ids from jsonb_array_elements_text(result->'ids');
 if plan.kind='emi' then
  cost:=ift_private.ift_amount(event.snapshot,'interest_amount')+ift_private.ift_amount(event.snapshot,'fee_amount');
  if cost>0 then
   extra:=public.ift_post_transaction(jsonb_build_object('type','expense','account_id',event.snapshot->>'cash_id','amount',cost,'category','Interest & fees','note','Confirmed installment interest and fees','transaction_date',p_posted_on),gen_random_uuid());
   ids:=ids||array(select value::uuid from jsonb_array_elements_text(extra->'ids'));
  end if;
 end if;
 update public.ift_occurrences set status='completed',transaction_id=ids[1] where id=event.id and user_id=auth.uid();
 return jsonb_build_object('ids',ids,'replayed',false);
end $$;
revoke all on function ift_private.ift_generate_pending_occurrences() from public,anon,authenticated;
revoke all on function public.ift_materialize_occurrences(date,date),public.ift_confirm_occurrence(uuid,uuid,date),ift_private.ift_occurrence_dates(jsonb,date,date),ift_private.ift_guard_occurrence(),ift_private.ift_sync_paused_occurrences() from public,anon;
grant execute on function public.ift_materialize_occurrences(date,date),public.ift_confirm_occurrence(uuid,uuid,date),ift_private.ift_occurrence_dates(jsonb,date,date),ift_private.ift_guard_occurrence(),ift_private.ift_sync_paused_occurrences() to authenticated;
notify pgrst,'reload schema';
commit;
