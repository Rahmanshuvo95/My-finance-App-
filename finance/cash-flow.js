import {cents} from '../ledger.js';
import {financialEffect} from '../transaction-semantics.js';
import {dhakaDate,monthEnd,validDate} from './dates.js';

// Cumulative posted flows, not a forecast or a reconstruction of missing history.
export function recordedCashFlow(rows,month,today=dhakaDate()){
 if(!/^\d{4}-\d{2}$/.test(month)||!validDate(month+'-01'))return {points:[],hasActivity:false};
 const entries=rows.filter(r=>r.transaction_date?.startsWith(month+'-')&&validDate(r.transaction_date));
 const index=new Map(rows.map(r=>[r.id,r]));
 const lastRecorded=entries.reduce((n,r)=>Math.max(n,Number(r.transaction_date.slice(-2))),0);
 const days=month===today.slice(0,7)?Math.max(Number(today.slice(-2)),lastRecorded):month>today.slice(0,7)?lastRecorded:Number(monthEnd(month).slice(-2));
 const daily=Array.from({length:days},()=>({income:0,expense:0}));let hasActivity=false;
 for(const row of entries){const effect=financialEffect(row,index),slot=daily[Number(row.transaction_date.slice(-2))-1];if(!slot)continue;slot.income+=effect.income*cents(row.amount);slot.expense+=effect.expense*cents(row.amount);if(effect.income||effect.expense)hasActivity=true;}
 let income=0,expense=0;const points=daily.map((p,i)=>{income+=p.income;expense+=p.expense;return {date:month+'-'+String(i+1).padStart(2,'0'),day:i+1,income,expense};});
 return {points,hasActivity};
}
