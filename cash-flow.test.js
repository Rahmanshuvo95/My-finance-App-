import test from 'node:test';
import assert from 'node:assert/strict';
import {recordedCashFlow} from './finance/cash-flow.js';
import {periodTotals} from './finance/engine.js';

test('recorded chart totals match the ledger, exclude principal transfers and retain refunds',()=>{
 const rows=[{id:'salary',type:'income',amount:'500.25',transaction_date:'2026-11-02'}, {id:'buy',type:'expense',amount:'100.10',transaction_date:'2026-11-04'}, {id:'refund',type:'income',amount:'20.05',reversal_of:'buy',transaction_date:'2026-11-09'}, {id:'principal',type:'transfer',amount:'9999',transaction_date:'2026-11-10'}];
 const f=recordedCashFlow(rows,'2026-11','2026-11-12'),summary=periodTotals(rows,'2026-11');
 assert.equal(f.points.length,12);assert.equal(f.points.at(-1).income,summary.income);assert.equal(f.points.at(-1).expense,summary.expense);assert.equal(f.points[3].expense,10010);assert.equal(f.points[8].expense,8005);
});
test('posted future dates stay reconciled, invalid dates do not create chart points, and missing data stays empty',()=>{
 assert.deepEqual(recordedCashFlow([],'2026-13','2026-11-02').points,[]);
 assert.equal(recordedCashFlow([],'2026-12','2026-11-02').hasActivity,false);
 const f=recordedCashFlow([{id:'posted',type:'expense',amount:'5',transaction_date:'2026-11-28'}],'2026-11','2026-11-02');assert.equal(f.points.length,28);assert.equal(f.points.at(-1).expense,500);
 const reversal=recordedCashFlow([{id:'old',type:'expense',amount:'30',transaction_date:'2026-10-01'},{id:'return',type:'income',amount:'10',reversal_of:'old',transaction_date:'2026-11-02'}],'2026-11','2026-11-02');assert.equal(reversal.points.at(-1).income,0);assert.equal(reversal.points.at(-1).expense,-1000);
});
