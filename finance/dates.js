const DAY=86400000;
export function validDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return false;const d=new Date(value+'T12:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===value;}
export function dhakaDate(now=new Date()){const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');}
export const addDays=(date,n)=>{if(!validDate(date)||!Number.isInteger(n))throw Error('Invalid calendar date.');return new Date(+new Date(date+'T12:00:00Z')+n*DAY).toISOString().slice(0,10);};
export const daysBetween=(a,b)=>Math.round((+new Date(b+'T12:00:00Z')-new Date(a+'T12:00:00Z'))/DAY);
export function monthEnd(month){const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m,0,12)).toISOString().slice(0,10);}
export function shiftMonth(date,n){if(!validDate(date)||!Number.isInteger(n))throw Error('Invalid calendar date.');const [y,m,d]=date.split('-').map(Number),first=new Date(Date.UTC(y,m-1+n,1,12)),last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0,12)).getUTCDate();return new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),Math.min(d,last),12)).toISOString().slice(0,10);}
export function occurrences(rule,from,to){
 if(!validDate(rule.start_date)||!validDate(from)||!validDate(to)||from>to||daysBetween(from,to)>370)return [];
 const start=rule.start_date,until=rule.end_date&&rule.end_date<to?rule.end_date:to,f=rule.frequency||'monthly';if(start>until||rule.status==='paused')return [];
 const months=(Number(from.slice(0,4))-Number(start.slice(0,4)))*12+Number(from.slice(5,7))-Number(start.slice(5,7));
 let i=Math.max(0,(f==='daily'?daysBetween(start,from):f==='weekly'?Math.floor(daysBetween(start,from)/7):f==='yearly'?Math.floor(months/12):months)-1),out=[];
 for(let count=0;count<380;count++,i++){const d=f==='daily'?addDays(start,i):f==='weekly'?addDays(start,i*7):shiftMonth(start,i*(f==='yearly'?12:1));if(d>until)break;if(d>=from)out.push(d);}
 return out;
}
