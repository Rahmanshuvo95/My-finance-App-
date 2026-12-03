import {cents,balances} from './ledger.js';
import {fundSummary} from './card-balances.js';
import {loanMeta} from './loan-meta.js';

export function availableFundLedger(accounts,transactions,{from='',to=''}={}){
 const ids=new Set(accounts.filter(a=>['cash','bank','mobile_banking'].includes(a.type)).map(a=>a.id));
 let opening=accounts.filter(a=>ids.has(a.id)).reduce((n,a)=>n+cents(a.opening_balance||0),0);
 const ordered=[...transactions].sort((a,b)=>String(a.transaction_date||'').localeCompare(String(b.transaction_date||''))||String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id||'').localeCompare(String(b.id||'')));
 let running=opening,inflow=0,outflow=0;const rows=[];
 for(const row of ordered){
  const source=ids.has(row.account_id),destination=row.type==='transfer'&&ids.has(row.transfer_account_id);
  if(!source&&!destination)continue;
  const amount=cents(row.amount);
  const change=loanMeta(row)?.action==='allocate'||(row.type==='transfer'&&!row.transfer_account_id)?0:(source?(row.type==='income'?amount:-amount):0)+(destination?amount:0);
  if(from&&row.transaction_date<from){running+=change;opening=running;continue;}
  if(to&&row.transaction_date>to)continue;
  running+=change;if(change>0)inflow+=change;else outflow-=change;
  rows.push({...row,change:change/100,balance:running/100,internal:source&&destination});
 }
 return {opening:opening/100,inflow:inflow/100,outflow:outflow/100,closing:running/100,rows,dashboard:fundSummary(accounts,balances(accounts,transactions)).available};
}
