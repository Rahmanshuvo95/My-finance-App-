import {isLoanOpening} from './loan-meta.js';
// Classification follows the original entry, while balances follow cash direction.
export function financialEffect(row,index){
 if(isLoanOpening(row)||row.type==='transfer')return {income:0,expense:0};
 if(row.reversal_of){const original=index.get(row.reversal_of);if(!original||original.reversal_of)return {income:0,expense:0};return original.type==='expense'?{income:0,expense:-1}:original.type==='income'?{income:-1,expense:0}:{income:0,expense:0};}
 return {income:row.type==='income'?1:0,expense:row.type==='expense'?1:0};
}
