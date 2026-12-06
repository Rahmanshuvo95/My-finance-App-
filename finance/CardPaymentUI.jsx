import React,{useState} from 'react';
import {money} from '../ledger.js';
import {daysBetween} from './dates.js';
import {payoffProjection,paymentForTarget} from './card-payments.js';
import './card-payments.css';

const cash=n=>money(n/100);
export function CardPaymentHistory({card,accounts}){
 const {rows,monthTotal,lastPayment}=card.payment;
 return <section className="panel card-payment-panel" aria-label={'Card payments for '+card.account.name}>
  <h3>Card Payments</h3>
  <dl><div><dt>Recorded this month</dt><dd>{cash(monthTotal)}</dd></div><div><dt>Last payment</dt><dd>{lastPayment?cash(lastPayment.net)+' · '+lastPayment.transaction_date:'None recorded'}</dd></div></dl>
  <details><summary>Payment history ({rows.length})</summary>{rows.length?<ul>{rows.map(row=><li key={row.id}><span>{row.transaction_date} · {accounts.find(a=>a.id===row.account_id)?.name||'Funding account'}</span><strong>{cash(row.net)} net</strong>{row.reversed>0&&<small>Original {cash(row.gross)} · {row.net===0?'Fully reversed':'Partially reversed'}: {row.reversals.map(r=>cash(Number(r.amount)*100)+' on '+r.transaction_date).join(', ')}</small>}</li>)}</ul>:<p className="muted">Payments recorded as transfers from a funding account appear here.</p>}</details>
  <small>Based on IFT records, not confirmed by your bank.</small>
 </section>;
}
const payoffText=(p,today)=>({
 clear:'No outstanding balance.',
 insufficient:'Insufficient payment history for an automatic estimate. Enter a monthly payment to try a scenario.',
 unavailable:'No combined date until all outstanding cards have an individual estimate.',
 invalid:'Enter valid non-negative amounts and an annual rate between 0% and 100%.',
 'not-decreasing':'Payments do not exceed new spending, interest and fees. No payoff date at this rate.',
 'beyond-horizon':'The estimated payoff exceeds 50 years.'
}[p.status]||`About ${p.months} ${p.months===1?'month':'months'} (${daysBetween(today,p.date)} days) · ${p.date}`);
function Scenario({card,today}){
 const [payment,setPayment]=useState(''),[spend,setSpend]=useState(''),[rate,setRate]=useState(''),[fee,setFee]=useState(''),[target,setTarget]=useState('6');
 const amount=(v,base)=>v===''?base:Math.round(Number(v)*100);
 const assumptions={outstanding:card.outstanding,spending:amount(spend,card.payment.monthlySpend??0),annualRate:rate===''?null:Number(rate),monthlyFee:amount(fee,0),today};
 const result=payoffProjection({...assumptions,payment:amount(payment,card.payment.monthlyPayment)}),targetPayment=paymentForTarget({...assumptions,months:Number(target)});
 return <details className="card-payoff-scenario"><summary>Adjust monthly payment and assumptions</summary>
 <div className="form-grid">
 <label>Monthly payment (BDT)<input type="number" min="0" step="0.01" placeholder={card.payment.monthlyPayment===null?'Enter amount':String(card.payment.monthlyPayment/100)} value={payment} onChange={e=>setPayment(e.target.value)}/></label>
 <label>New monthly spending (BDT)<input type="number" min="0" step="0.01" placeholder={String((card.payment.monthlySpend??0)/100)} value={spend} onChange={e=>setSpend(e.target.value)}/></label>
 <label>Annual interest rate (%)<input type="number" min="0" max="100" step="0.01" placeholder="Not included" value={rate} onChange={e=>setRate(e.target.value)}/></label>
 <label>Monthly fees (BDT)<input type="number" min="0" step="0.01" placeholder="Not included" value={fee} onChange={e=>setFee(e.target.value)}/></label></div>
 <p role="status">{payoffText(result,today)}</p>
 <label>Payoff target <select value={target} onChange={e=>setTarget(e.target.value)}>{[3,6,12,24].map(n=><option key={n} value={n}>{n} months</option>)}</select></label>
 {targetPayment!==null&&<p>Estimated payment for this target: <strong>{cash(targetPayment)} / month</strong></p>}</details>;
}
export function CreditCardPayoff({state}){
 if(!state.cards.length)return null;
 return <section className="card-payment-panel" aria-label="Credit card payoff forecast"><h3>Credit Card Payoff Forecast</h3>
  <div><strong>All credit cards: {cash(state.cards.reduce((n,c)=>n+c.outstanding,0))} outstanding</strong><p>{payoffText(state.cardPayoff,state.today)}</p></div>
  <small>Estimates assume monthly payments continue at the recorded pace and include recorded new spending. Interest and fees are excluded unless entered for a scenario. Each card is projected separately; no extra payments are shifted between cards.</small>
  {state.cards.map(card=><section className="card-payoff-row" key={card.account.id}><h4>{card.account.name} · {cash(card.outstanding)} outstanding</h4>
  <p>{payoffText(card.payoff,state.today)}</p>
  {card.payment.monthlyPayment!==null&&<p className="muted">{cash(card.payment.monthlyPayment)} monthly payments · {cash(card.payment.monthlySpend)} new monthly spending</p>}
  <details><summary>Last 30 / 60 / 90 days</summary><ul>{card.payment.windows.map(w=><li key={w.days}><span>{w.days} days</span><strong>{cash(w.paid)} paid · {cash(w.spent)} spent</strong></li>)}</ul></details>
  {card.outstanding>0&&<Scenario card={card} today={state.today}/>}</section>)}
 </section>;
}
