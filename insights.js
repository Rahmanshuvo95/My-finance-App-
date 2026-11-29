import {isLoanOpening} from './loan-meta.js';
import { cents } from './ledger.js';
import {financialEffect} from './transaction-semantics.js';

export function categoryInsights(transactions, month, type) {
 const groups = new Map();
 const index=new Map(transactions.map(t=>[t.id,t]));
 for (const row of transactions) {
  const effect=financialEffect(row,index)[type];
  if (isLoanOpening(row) || !effect || row.transaction_date.slice(0, 7) !== month) continue;
  const name = (row.reversal_of?index.get(row.reversal_of)?.category:row.category)?.trim() || 'Other';
  groups.set(name, (groups.get(name) || 0) + cents(row.amount)*effect);
 }
 const totalCents = [...groups.values()].reduce((a, b) => a + b, 0);
 return {total: totalCents / 100, categories: [...groups].sort((a,b) => b[1]-a[1]).map(([name, value]) => ({name, amount:value/100, share:totalCents ? value/totalCents*100 : 0}))};
}
