import {useCallback,useEffect,useRef,useState} from 'react';
import {balances,cents,validateTransaction} from '../ledger.js';
import {loanPayload,loanSummary} from '../loans.js';
import {loanMeta} from '../loan-meta.js';
import {addDays,dhakaDate,shiftMonth} from './dates.js';
import {calendarEvents,DEFAULT_PREFS} from './engine.js';
const make=(id,kind,data)=>({id,kind,data,status:'active'});
export function demoPlanning(today=dhakaDate()){
 const month=today.slice(0,7),next=addDays(today,3);
 return {preferences:{...DEFAULT_PREFS,planning_confirmed:true,debt_payments_confirmed:true,monthly_debt_payments:1950,monthly_net_income:63000,essential_monthly_amount:20000,reserve_target:20000},items:[
  make('plan-rent','commitment',{name:'Home rent',amount:17000,type:'expense',category:'Bills',account_id:'demo-bank',due_date:next}),
  make('plan-food','budget',{name:'Food & drinks',amount:10000,category:'Food & drinks',month,essential:false}),
  make('plan-overall','budget',{name:'Monthly spending',amount:35000,category:'all',month,essential:false}),
  make('plan-reserve','goal',{name:'Emergency reserve',amount:60000,account_id:'demo-savings',allocated_amount:5000,emergency:true,due_date:shiftMonth(today,6)}),
  make('plan-statement','statement',{name:'SEBL statement',account_id:'demo-card',amount:9500,minimum_due:950,period_start:shiftMonth(today,-1),statement_date:addDays(today,-5),due_date:next,confirmed:true}),
  make('plan-loan','loan_due',{name:'Hasan monthly repayment',account_id:'demo-loan',cash_id:'demo-bank',person:'Hasan',action:'repay',type:'transfer',amount:1000,due_date:addDays(today,7)}),
  make('plan-salary','recurring',{name:'Monthly salary',type:'income',amount:51000,account_id:'demo-bank',category:'Salary',start_date:addDays(today,2),frequency:'monthly'}),
  make('template-lunch','template',{name:'Lunch',type:'expense',amount:250,account_id:'demo-cash',category:'Food & drinks',note:'Lunch'})
 ],events:[]};
}
export function validatePlan(kind,d,accounts,items,rows,id){
 if(!String(d.name||'').trim()||String(d.name).length>100)throw Error('Enter a name, up to 100 characters.');
 for(const key of ['account_id','transfer_account_id','cash_id'])if(d[key]&&!accounts.some(a=>a.id===d[key]))throw Error('Choose one of your accounts.');
 if(!['parser','emi'].includes(kind)&&cents(d.amount)<=0)throw Error('Amount must be positive.');
 if(kind==='budget'&&!/^\d{4}-\d{2}$/.test(d.month))throw Error('Choose a budget month.');
 if(kind==='goal'){
  const account=accounts.find(a=>a.id===d.account_id);if(account?.type!=='savings')throw Error('Choose a savings account.');
  const allocated=cents(d.allocated_amount||0);if(allocated<0)throw Error('Allocation cannot be negative.');
  const other=items.filter(i=>i.id!==id&&i.kind==='goal'&&i.status==='active'&&i.data.account_id===account.id).reduce((n,i)=>n+cents(i.data.allocated_amount||0),0);
  if(allocated+other>Math.max(0,cents(balances(accounts,rows)[account.id]||0)))throw Error('These savings are already allocated. Release an allocation or contribute first.');
 }
 if(kind==='statement'&&accounts.find(a=>a.id===d.account_id)?.type!=='credit_card')throw Error('Choose a credit card.');
 if(kind==='emi'&&(!d.terms_confirmed||cents(d.principal_amount)<=0||cents(d.interest_amount)<0||cents(d.fee_amount)<0))throw Error('Confirm principal, interest and fees from your installment terms.');
 if(kind==='loan_due'){
  const account=accounts.find(a=>a.id===d.account_id);if(!['loan','receivable'].includes(account?.type))throw Error('Choose a loan or receivable account.');
  const person=loanSummary(account,rows,balances(accounts,rows)[account.id]).people.find(p=>p.name.toLowerCase()===String(d.person||'').trim().toLowerCase());if(!person||cents(d.amount)>cents(person.balance))throw Error('Reminder amount cannot exceed this person’s outstanding balance.');
 }
 if(['recurring','template'].includes(kind)){validateTransaction({...d,transaction_date:d.start_date||dhakaDate()});if(accounts.some(a=>['loan','receivable'].includes(a.type)&&[d.account_id,d.transfer_account_id].includes(a.id)))throw Error('Use a loan reminder or installment for loan principal.');}
}
export function useFinancialData({db,demo,uid,accounts,transactions,setTransactions,reload}){
 const initial=useRef(demo?demoPlanning():{preferences:{},items:[],events:[]});
 const [preferences,setPreferences]=useState(initial.current.preferences),[items,setItems]=useState(initial.current.items),[events,setEvents]=useState(initial.current.events),[ready,setReady]=useState(demo),[error,setError]=useState('');
 const alive=useRef(true),version=useRef(0),receipts=useRef(new Map()),current=useRef({accounts,transactions,items,events,uid});current.current={accounts,transactions,items,events,uid};
 useEffect(()=>()=>{alive.current=false;version.current++;},[]);
 const refresh=useCallback(async()=>{
  if(demo||!uid)return;const request=++version.current;
  async function all(table){let rows=[];for(let offset=0;offset<50000;offset+=1000){let q=db.from(table).select('*');if(table==='ift_occurrences')q=q.lte('occurrence_date',addDays(dhakaDate(),90));const result=await q.order(table==='ift_occurrences'?'occurrence_date':table==='ift_items'?'created_at':'updated_at').range(offset,offset+999);if(result.error)throw result.error;rows.push(...result.data);if(result.data.length<1000)return rows;}throw Error('Planning data is too large to load safely.');}
  try{const [p,i,e]=await Promise.all([all('ift_preferences'),all('ift_items'),all('ift_occurrences')]);if(alive.current&&request===version.current){setPreferences(p[0]?.data||{});setItems(i);setEvents(e);setReady(true);setError('');}}
  catch{if(alive.current&&request===version.current){setReady(false);setError('Financial planning setup is pending for this account. Existing ledger features remain available.');}}
 },[db,demo,uid]);
 useEffect(()=>{if(!demo){setPreferences({});setItems([]);setEvents([]);setReady(false);receipts.current.clear();refresh();}},[uid,refresh,demo]);
 async function savePreferences(data){
  const weights=Object.values(data.weights||DEFAULT_PREFS.weights);if(weights.reduce((a,b)=>a+Number(b),0)!==100)throw Error('Health-score weights must total 100.');
  if(demo){setPreferences(data);return;}if(!ready||!uid)throw Error('Planning database setup is required.');
  const r=await db.from('ift_preferences').upsert({user_id:uid,data}).select('user_id');if(r.error||r.data?.length!==1)throw Error(r.error?.message||'Preferences were not saved.');await refresh();
 }
 async function saveItem(kind,data,id){
  const c=current.current;validatePlan(kind,data,c.accounts,c.items,c.transactions,id);
  if(kind==='budget'&&c.items.some(i=>i.id!==id&&i.kind===kind&&i.status==='active'&&i.data.month===data.month&&i.data.category===data.category))throw Error('Edit the existing budget for this category and month.');
  if(demo){setItems(old=>id?old.map(i=>i.id===id?{...i,data}:i):[...old,make(crypto.randomUUID(),kind,data)]);return;}
  if(!ready||!uid)throw Error('Planning database setup is required.');const q=id?db.from('ift_items').update({data}).eq('id',id):db.from('ift_items').insert({user_id:uid,kind,data});const r=await q.select('id');if(r.error||r.data?.length!==1)throw Error(r.error?.message||'The plan was not saved.');
  if(['recurring','emi'].includes(kind)){const generated=await db.rpc('ift_materialize_occurrences');if(generated.error)throw Error('Rule saved; scheduled-event generation needs a refresh.');}await refresh();
 }
 async function changeItem(id,status){if(demo){setItems(old=>old.map(i=>i.id===id?{...i,status}:i));setEvents(old=>old.map(e=>e.rule_id!==id||e.occurrence_date<dhakaDate()?e:status==='paused'&&e.status==='pending'?{...e,status:'skipped',paused_by_rule:true}:status==='active'&&e.status==='skipped'&&e.paused_by_rule?{...e,status:'pending',paused_by_rule:false}:e));return;}const r=await db.from('ift_items').update({status}).eq('id',id).select('id');if(r.error||r.data?.length!==1)throw Error(r.error?.message||'The plan could not be updated.');if(status==='active')await db.rpc('ift_materialize_occurrences');await refresh();}
 async function removeItem(id){if(demo){setItems(old=>old.filter(i=>i.id!==id));return;}const r=await db.from('ift_items').delete().eq('id',id).select('id');if(r.error||r.data?.length!==1)throw Error(r.error?.message||'The plan could not be removed.');await refresh();}
 function demoBatch(payloads,requestId,existing){
  const serialized=JSON.stringify({payloads,id:existing?.id}),prior=receipts.current.get(requestId);if(prior){if(prior.serialized!==serialized)throw Error('This request has already been saved. Refresh before changing it.');return {ids:prior.ids,replayed:true};}
  const c=current.current;let next=[...c.transactions],ids=[];
  for(const payload of payloads){
   validateTransaction(payload);const original=next.find(t=>t.id===payload.reversal_of);
   if(payload.reversal_of){if(!original||original.reversal_of||loanMeta(original))throw Error('Choose an original non-loan transaction.');const refunded=next.filter(t=>t.reversal_of===original.id&&t.id!==existing?.id).reduce((n,t)=>n+cents(t.amount),0);if(refunded+cents(payload.amount)>cents(original.amount))throw Error('Amount exceeds the unreversed balance.');}
   if(payload.reliable_reference&&next.some(t=>t.id!==existing?.id&&t.account_id===payload.account_id&&t.reliable_reference&&t.external_reference===payload.external_reference&&t.reference_source===payload.reference_source))throw Error('This reviewed transaction reference is already recorded.');
   if(payload.planning_item_id){const plan=c.items.find(i=>i.id===payload.planning_item_id),paid=next.filter(t=>t.planning_item_id===plan?.id&&t.id!==existing?.id).reduce((n,t)=>n+cents(t.amount),0);if(!plan||paid+cents(payload.amount)>cents(plan.data.amount))throw Error('Payment exceeds the remaining obligation.');}
   const row={...existing,...payload,id:existing?.id||crypto.randomUUID(),created_at:existing?.created_at||new Date().toISOString(),client_request_id:requestId};next=existing?next.map(t=>t.id===existing.id?row:t):[row,...next];ids.push(row.id);
  }
  const after=balances(c.accounts,next);for(const a of c.accounts.filter(a=>a.type==='savings')){let allocated=c.items.filter(i=>i.kind==='goal'&&i.status==='active'&&i.data.account_id===a.id).reduce((n,i)=>n+cents(i.data.allocated_amount||0),0);allocated+=payloads.filter(p=>p.goal_id&&p.transfer_account_id===a.id&&!existing).reduce((n,p)=>n+cents(p.amount),0);if(allocated>Math.max(0,cents(after[a.id]||0)))throw Error('Release savings allocations before withdrawing these funds.');}
  setTransactions(next);current.current.transactions=next;
  for(const p of payloads)if(p.goal_id&&!existing)setItems(old=>old.map(i=>i.id===p.goal_id?{...i,data:{...i.data,allocated_amount:(cents(i.data.allocated_amount||0)+cents(p.amount))/100}}:i));
  receipts.current.set(requestId,{serialized,ids});return {ids,replayed:false};
 }
 async function postTransaction(payload,requestId,existing){
  if(demo)return demoBatch([payload],requestId,existing);
  if(!uid)throw Error('Sign in again.');
  if(!ready){if(payload.reversal_of||payload.goal_id||payload.planning_item_id||payload.reliable_reference)throw Error('Database setup is required for this new financial feature.');const legacy=Object.fromEntries(['type','account_id','transfer_account_id','amount','category','note','transaction_date'].map(k=>[k,payload[k]]));const q=existing?db.from('transactions').update(legacy).eq('id',existing.id).eq('user_id',uid):db.from('transactions').insert({...legacy,user_id:uid});const r=await q.select('id');if(r.error||r.data?.length!==1)throw Error(r.error?.message||'The entry was not saved.');await reload();return {ids:r.data.map(r=>r.id)};}
  const r=await db.rpc('ift_post_transaction',{p_payload:payload,p_request_id:requestId,p_id:existing?.id||null});if(r.error||!r.data?.ids?.length)throw Error(r.error?.message||'The entry was not confirmed.');await reload();return r.data;
 }
 async function confirmEvent(event,postedOn=dhakaDate()){
  if(event.date>dhakaDate()||postedOn>dhakaDate())throw Error('Future income or expenses remain planned until their occurrence date.');
  if(demo){const c=current.current,prior=c.events.find(e=>e.rule_id===event.rule_id&&e.occurrence_date===event.date);if(prior?.status==='completed')return {ids:[prior.transaction_id],replayed:true};const rule=c.items.find(i=>i.id===event.rule_id);if(rule?.status!=='active'||prior?.status==='skipped')throw Error('This rule is paused or the occurrence is skipped.');const d=event.snapshot||rule.data;let payloads;
   if(rule.kind==='emi'){
    const account=c.accounts.find(a=>a.id===d.account_id),values=balances(c.accounts,c.transactions);
    const principal=account.type==='loan'?loanPayload({loan_id:account.id,action:'repay',person:d.person,cash_id:d.cash_id,amount:d.principal_amount,transaction_date:postedOn,note:'Installment principal'},c.accounts,c.transactions,values):{type:'transfer',account_id:d.cash_id,transfer_account_id:d.account_id,amount:d.principal_amount,category:'Transfer',note:'Installment principal',transaction_date:postedOn};
    payloads=[principal];const cost=(cents(d.interest_amount)+cents(d.fee_amount))/100;if(cost>0)payloads.push({type:'expense',account_id:d.cash_id,amount:cost,category:'Interest & fees',note:'Installment costs',transaction_date:postedOn});
   }else payloads=[{...d,transaction_date:postedOn,transfer_account_id:d.type==='transfer'?d.transfer_account_id:null}];
   const result=demoBatch(payloads,'occurrence:'+event.rule_id+':'+event.date);const saved={id:prior?.id||crypto.randomUUID(),rule_id:event.rule_id,occurrence_date:event.date,snapshot:{...d,kind:rule.kind},status:'completed',transaction_id:result.ids[0]};setEvents(old=>[...old.filter(e=>e.rule_id!==event.rule_id||e.occurrence_date!==event.date),saved]);current.current.events=[...c.events.filter(e=>e.rule_id!==event.rule_id||e.occurrence_date!==event.date),saved];return result;
  }
  let saved=events.find(e=>e.rule_id===event.rule_id&&e.occurrence_date===event.date);if(!saved){const r=await db.rpc('ift_materialize_occurrences');if(r.error)throw Error(r.error.message);const e=await db.from('ift_occurrences').select('*').eq('rule_id',event.rule_id).eq('occurrence_date',event.date);if(e.error||!e.data?.[0])throw Error('The scheduled occurrence could not be prepared.');saved=e.data[0];}
  const r=await db.rpc('ift_confirm_occurrence',{p_id:saved.id,p_request_id:crypto.randomUUID(),p_posted_on:postedOn});if(r.error)throw Error(r.error.message);await reload();return r.data;
 }
 async function skipEvent(event){
  if(demo){const c=current.current,record={id:crypto.randomUUID(),rule_id:event.rule_id,occurrence_date:event.date,snapshot:{...event.snapshot,kind:event.source},status:'skipped',transaction_id:null};setEvents(old=>[...old.filter(e=>e.rule_id!==event.rule_id||e.occurrence_date!==event.date),record]);return;}
  await db.rpc('ift_materialize_occurrences');const r=await db.from('ift_occurrences').update({status:'skipped'}).eq('rule_id',event.rule_id).eq('occurrence_date',event.date).eq('status','pending').select('id');if(r.error||r.data?.length!==1)throw Error(r.error?.message||'The occurrence could not be skipped.');await refresh();
 }
 function removeDemoTransaction(id){const row=current.current.transactions.find(t=>t.id===id);if(row?.goal_id)setItems(old=>old.map(i=>i.id===row.goal_id?{...i,data:{...i.data,allocated_amount:Math.max(0,cents(i.data.allocated_amount||0)-cents(row.amount))/100}}:i));setEvents(old=>old.map(e=>e.transaction_id===id?{...e,status:'skipped',transaction_id:null}:e));}
 function resetDemoPlanning(){setItems(old=>old.map(i=>i.kind==='goal'?{...i,data:{...i.data,allocated_amount:0}}:['recurring','emi'].includes(i.kind)?{...i,status:'paused'}:['statement','commitment','loan_due'].includes(i.kind)?{...i,status:'archived'}:i));setEvents(old=>old.map(e=>({...e,status:'skipped',transaction_id:null})));}
 return {preferences,items,events,ready,error,refresh,savePreferences,saveItem,changeItem,removeItem,postTransaction,confirmEvent,skipEvent,removeDemoTransaction,resetDemoPlanning};
}
