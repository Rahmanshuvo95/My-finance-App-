import {balances,cents} from '../ledger.js';
import {financialEffect} from '../transaction-semantics.js';
import {loanMeta} from '../loan-meta.js';
import {addDays,shiftMonth} from './dates.js';

const fundingTypes=new Set(['cash','bank','mobile_banking','savings']);
export function paymentDestination(row,accounts){
 if(row.type!=='transfer'||row.reversal_of||loanMeta(row))return null;
 if(!accounts.some(a=>a.id===row.account_id&&fundingTypes.has(a.type)))return null;
 return accounts.find(a=>a.id===row.transfer_account_id&&a.type==='credit_card')||null;
}
export function paymentConfirmation(row,accounts,transactions,existing){
 const card=paymentDestination(row,accounts);if(!card)return null;
 const previous=balances([card],transactions)[card.id];
 const updated=balances([card],[...transactions.filter(t=>!existing||t.id!==existing.id),row])[card.id];
 return {outstandingBefore:Math.max(0,-previous),outstandingAfter:Math.max(0,-updated),available:card.credit_limit==null?null:Math.max(0,Number(card.credit_limit)+updated),edited:!!existing};
}
// Restate the original payment in its original period, using linked reversals
// posted by the as-of date. Keep all source transactions unchanged.
export function netCardPaymentRows(card,accounts,transactions,today){
 const originals=new Map(transactions
  .filter(t=>t.transaction_date<=today&&t.transfer_account_id===card.id&&paymentDestination(t,accounts))
  .map(t=>[t.id,t]));
 const byOriginal=new Map();
 for(const reversal of transactions){
  if(!reversal.reversal_of||reversal.type!=='transfer'||reversal.transaction_date>today)continue;
  const original=originals.get(reversal.reversal_of);
  if(!original||reversal.transaction_date<original.transaction_date||
     reversal.account_id!==original.transfer_account_id||reversal.transfer_account_id!==original.account_id)continue;
  const items=byOriginal.get(original.id)||[];
  items.push(reversal);byOriginal.set(original.id,items);
 }
 return [...originals.values()].map(row=>{
  const gross=cents(row.amount),reversals=byOriginal.get(row.id)||[];
  const reversed=Math.min(gross,reversals.reduce((n,r)=>n+cents(r.amount),0));
  return {...row,gross,reversed,net:gross-reversed,reversals};
 }).sort((a,b)=>b.transaction_date.localeCompare(a.transaction_date)||(b.created_at||'').localeCompare(a.created_at||''));
}
export function summarizeCardPayments(card,accounts,transactions,today,historyStart){
 const index=new Map(transactions.map(t=>[t.id,t]));
 const rows=netCardPaymentRows(card,accounts,transactions,today);
 const recent=rows.filter(t=>t.net>0&&t.transaction_date>=addDays(today,-89));
 const monthTotal=rows.filter(t=>t.transaction_date.slice(0,7)===today.slice(0,7)).reduce((n,t)=>n+t.net,0);
 const lastPayment=rows.find(t=>t.net>0)||null;
 const windows=[30,60,90].map(days=>{
  const from=addDays(today,1-days);
  const paid=recent.filter(t=>t.transaction_date>=from).reduce((n,t)=>n+t.net,0);
  const spent=Math.max(0,transactions.filter(r=>r.account_id===card.id&&r.transaction_date>=from&&r.transaction_date<=today).reduce((n,r)=>n+cents(r.amount)*financialEffect(r,index).expense,0));
  return {days,paid,spent};
 });
 // Require a meaningful sequence and a covered 90-day window for a default forecast.
 const coverage=historyStart||rows.at(-1)?.transaction_date;
 const ready=!!coverage&&coverage<=addDays(today,-89)&&new Set(recent.map(t=>t.transaction_date)).size>=2&&recent[0].transaction_date>=addDays(recent.at(-1).transaction_date,25);
 return {rows,monthTotal,lastPayment,windows,monthlyPayment:ready?Math.round(windows[2].paid/3):null,monthlySpend:ready?Math.round(windows[2].spent/3):null};
}
export function payoffProjection({outstanding,payment,spending=0,annualRate=null,monthlyFee=0,today}){
 if(outstanding===0)return {status:'clear',months:0,date:today};
 if(payment===null)return {status:'insufficient'};
 if(![outstanding,payment,spending,monthlyFee].every(x=>Number.isSafeInteger(x)&&x>=0)||annualRate!==null&&(!Number.isFinite(annualRate)||annualRate<0||annualRate>100))return {status:'invalid'};
 let remaining=outstanding;
 for(let months=1;months<=600;months++){
  const next=remaining+Math.round(remaining*(annualRate??0)/1200)+spending+monthlyFee-payment;
  if(next<=0)return {status:'estimate',months,date:shiftMonth(today,months)};
  if(next>=remaining)return {status:'not-decreasing'};
  remaining=next;
 }
 return {status:'beyond-horizon'};
}
export function combinedPayoff(cards,today){
 const owing=cards.filter(c=>c.outstanding>0);
 if(!owing.length)return {status:'clear',months:0,date:today};
 if(owing.some(c=>c.payoff.status!=='estimate'))return {status:'unavailable'};
 const months=Math.max(...owing.map(c=>c.payoff.months));
 return {status:'estimate',months,date:shiftMonth(today,months)};
}
export function paymentForTarget({outstanding,spending=0,annualRate=null,monthlyFee=0,today,months}){
 if(outstanding===0)return 0;
 if(!Number.isInteger(months)||months<1||months>600)return null;
 let low=0,high=outstanding+Math.round(outstanding*(annualRate??0)/1200)+spending+monthlyFee;
 if(!Number.isSafeInteger(high)||high<1)return null;
 const reaches=payment=>{const r=payoffProjection({outstanding,payment,spending,annualRate,monthlyFee,today});return r.status==='estimate'&&r.months<=months;};
 if(!reaches(high))return null;
 while(low<high){const mid=Math.floor((low+high)/2);if(reaches(mid))high=mid;else low=mid+1;}
 return low;
}
