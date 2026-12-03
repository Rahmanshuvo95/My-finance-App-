import test from 'node:test';
import assert from 'node:assert/strict';
import {availableFundLedger} from './fund-ledger.js';
const accounts=[{id:'cash',type:'cash',opening_balance:20000},{id:'bank',type:'bank',opening_balance:0},{id:'loan',type:'loan',opening_balance:0},{id:'receivable',type:'receivable',opening_balance:0},{id:'card',type:'credit_card',opening_balance:-1000},{id:'save',type:'savings',opening_balance:2000}];
const tx=(id,type,account_id,amount,transfer_account_id)=>({id,type,account_id,amount,transfer_account_id,transaction_date:'2026-11-'+String(id).padStart(2,'0')});
test('combined ledger reconciles loans, transfers, credit and savings to liquid funds',()=>{
 const rows=[tx(1,'income','bank',51000),tx(2,'transfer','loan',50000,'cash'),tx(3,'expense','cash',30000),tx(4,'transfer','bank',20000,'receivable'),tx(5,'transfer','bank',10000,'loan'),tx(6,'transfer','receivable',5000,'bank'),tx(7,'transfer','cash',1000,'bank'),tx(8,'expense','card',500)];
 const result=availableFundLedger(accounts,rows);
 assert.equal(result.opening,20000);assert.equal(result.inflow,106000);assert.equal(result.outflow,60000);assert.equal(result.closing,66000);assert.equal(result.dashboard,66000);assert.equal(result.rows.length,7);assert.equal(result.rows.at(-1).change,0);
 const filtered=availableFundLedger(accounts,rows,{from:'2026-11-04',to:'2026-11-06'});assert.equal(filtered.opening,91000);assert.equal(filtered.closing,66000);
});
test('fractional taka and negative balances remain exact',()=>{
 const result=availableFundLedger([{id:'cash',type:'cash',opening_balance:0.01}],[tx(1,'expense','cash',0.03),tx(2,'income','cash',0.01)]);
 assert.equal(result.closing,-0.01);assert.equal(result.closing,result.dashboard);
});
