import {test} from 'node:test';
import assert from 'node:assert/strict';
import {balances,totals} from './ledger.js';
import {fundSummary} from './card-balances.js';
import {combinedPayoff,paymentForTarget,paymentConfirmation,paymentDestination,payoffProjection,summarizeCardPayments} from './finance/card-payments.js';

const today='2026-12-06';
const bank={id:'bank',type:'bank',opening_balance:42000};
const card={id:'card',type:'credit_card',opening_balance:-30000,credit_limit:100000};
const other={id:'other',type:'credit_card',opening_balance:0};
const accounts=[bank,card,other];
const transfer=(id,date,amount,from='bank',to='card')=>({id,type:'transfer',transaction_date:date,amount,account_id:from,transfer_account_id:to});
test('card payments use bank-to-card transfers only and do not count as income or expense',()=>{
 const row=transfer('p',today,10000);assert.equal(paymentDestination(row,accounts),card);
 for(const nonPayment of [transfer('x',today,500,'other'),transfer('x',today,500,'card','bank'),{...row,reversal_of:'prior'},{...row,type:'income'}])assert.equal(paymentDestination(nonPayment,accounts),null);
 assert.deepEqual(paymentConfirmation(row,accounts,[],null),{outstandingBefore:30000,outstandingAfter:20000,available:80000,edited:false});
 assert.deepEqual(paymentConfirmation({...row,amount:12000},accounts,[row],row),{outstandingBefore:20000,outstandingAfter:18000,available:82000,edited:true});
 assert.deepEqual(totals([row],'2026-12'),{income:0,expense:0});
 assert.deepEqual(fundSummary(accounts,balances(accounts,[row])),{available:32000,cards:20000,otherDebt:0});
});
test('history uses dated persisted transfers, ignores other cards and future transfers, and separates card spending',()=>{
 const rows=[transfer('old','2026-09-08',4000),transfer('oct','2026-10-21',6000),transfer('nov','2026-11-18',8000),transfer('dec',today,10000),transfer('future','2026-12-07',20000),transfer('other',today,1000,'bank','other'),{id:'e',type:'expense',account_id:'card',amount:900,transaction_date:today}];
 const info=summarizeCardPayments(card,accounts,rows,today);
 assert.deepEqual(info.rows.map(r=>r.id),['dec','nov','oct','old']);
 assert.equal(info.monthTotal,1000000);
 assert.deepEqual(info.windows.map(w=>[w.days,w.paid,w.spent]),[[30,1800000,90000],[60,2400000,90000],[90,2800000,90000]]);
 assert.equal(info.monthlyPayment,933333);
 assert.equal(summarizeCardPayments(card,accounts,[rows[2]],today).monthlyPayment,null);
});
test('forecast handles paid cards, insufficient history, spending, fees, interest and non-decreasing debt',()=>{
 const give=(opts)=>payoffProjection({outstanding:12000000,payment:3000000,today,...opts});
 assert.deepEqual(give({}),{status:'estimate',months:4,date:'2027-04-06'});
 assert.equal(give({spending:1500000,annualRate:18,monthlyFee:2500}).months,9);
 assert.equal(give({spending:3000000}).status,'not-decreasing');
 assert.equal(give({payment:null}).status,'insufficient');
 assert.equal(give({outstanding:0}).status,'clear');
 assert.equal(give({annualRate:-1}).status,'invalid');
 assert.equal(paymentForTarget({outstanding:12000000,spending:1000000,months:6,today}),3000000);
 assert.equal(combinedPayoff([{outstanding:1,payoff:give({})},{outstanding:2,payoff:give({spending:1000000})}],today).months,6);
 assert.equal(combinedPayoff([{outstanding:1,payoff:give({payment:null})}],today).status,'unavailable');
});
