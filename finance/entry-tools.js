import {cents} from '../ledger.js';
import {dhakaDate,validDate,daysBetween} from './dates.js';
const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function duplicateCandidates(candidate,rows){
 const amount=cents(candidate.amount),note=normalize(candidate.note),date=candidate.transaction_date;return rows.filter(r=>r.id!==candidate.id&&!r.reversal_of).map(r=>{
  const sameRef=candidate.external_reference&&r.external_reference&&normalize(candidate.external_reference)===normalize(r.external_reference)&&candidate.reference_source===r.reference_source&&candidate.account_id===r.account_id;
  const same=amount===cents(r.amount)&&candidate.type===r.type&&candidate.account_id===r.account_id&&(candidate.transfer_account_id||null)===(r.transfer_account_id||null);
  const close=same&&Math.abs(daysBetween(date,r.transaction_date))<=1,exact=close&&date===r.transaction_date&&note===normalize(r.note)&&normalize(candidate.category)===normalize(r.category);
  return sameRef||close?{row:r,kind:sameRef||exact?'exact':'possible',reason:sameRef?'The transaction reference already exists.':exact?'Account, amount, date, type and details match.':'The same amount and account occur within one day.'}:null;
 }).filter(Boolean).sort((a,b)=>(a.kind==='exact'?-1:1)-(b.kind==='exact'?-1:1));
}
const keywords={Salary:['salary','payroll','wages'],Business:['invoice','client','business','sales'], 'Food & drinks':['restaurant','lunch','dinner','kfc','foodpanda','coffee','cafe','pizza','food'],Transport:['uber','pathao','fuel','cng','transport','bus','ride'],Bills:['electricity','desco','dpdc','wasa','internet','utility','rent'],Health:['pharmacy','medicine','hospital','doctor','health'],Shopping:['daraz','aarong','shopping','clothing','fashion'],Family:['family','school','baby'],Education:['tuition','course','education','university']};
export function suggestCategories(text,type,rows=[]){const query=normalize(text),scores=new Map();if(!query)return [];for(const [category,words]of Object.entries(keywords))if(words.some(w=>query.includes(w)))scores.set(category,4);for(const r of rows){if(r.type!==type||r.reversal_of)continue;const description=normalize(r.note),words=query.split(' ').filter(w=>w.length>2);if(description&&words.some(w=>description.includes(w)))scores.set(r.category,(scores.get(r.category)||0)+2);}return [...scores].filter(([c])=>c).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([category,score])=>({category,reason:score>4?'Your confirmed entries and merchant keywords':'Merchant or description keywords'}));}
export const SMS_PROVIDERS={city:{label:'City Bank',detect:/city\s*bank|citytouch|amex/i},sebl:{label:'Southeast Bank',detect:/southeast|sebl/i},bkash:{label:'bKash',detect:/bkash|bKash/i},nagad:{label:'Nagad',detect:/nagad/i},rocket:{label:'Rocket',detect:/rocket|dbbl/i},generic:{label:'Other bank',detect:/./}};
export function parseSMS(raw,{provider='auto',today=dhakaDate(),rules=[]}={}){
 const text=String(raw||'').replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d));if(!text.trim()||text.length>6000)throw Error('Paste one SMS, up to 6,000 characters.');
 const source=provider==='auto'?(Object.entries(SMS_PROVIDERS).find(([key,v])=>key!=='generic'&&v.detect.test(text))?.[0]||'generic'):provider;
 if(!SMS_PROVIDERS[source])throw Error('Choose a supported provider.');
 const warnings=[],fields={};
 let amountMatch=/\b(?:BDT|Tk\.?|Taka)\s*([\d,]+(?:\.\d{1,2})?)\b/i.exec(text)||/\b([\d,]+(?:\.\d{1,2})?)\s*(?:BDT|Taka)\b/i.exec(text);
 const custom=rules.find(r=>r.provider===source);if(custom?.amount_after){const at=text.toLowerCase().indexOf(custom.amount_after.toLowerCase());if(at>=0){const m=/^[^\d]{0,12}([\d,]+(?:\.\d{1,2})?)/.exec(text.slice(at+custom.amount_after.length));if(m)amountMatch=m;}}
 const amount=amountMatch?amountMatch[1].replaceAll(',',''):null;if(amount){try{if(cents(amount)<=0)warnings.push('The detected amount is not positive.');}catch{warnings.push('Amount precision needs review.');}}else warnings.push('Transaction amount was not recognized. Enter it manually.');
 const currency=/\b(?:USD|EUR|GBP|INR)\b/i.exec(text)?.[0]?.toUpperCase()||'BDT';if(currency!=='BDT')warnings.push('Foreign currency cannot be posted to this BDT ledger without a reviewed BDT amount.');
 const reference=/(?:Trx\s*ID|Txn\s*ID|Transaction\s*(?:ID|Ref(?:erence)?)|Ref(?:erence)?)\s*[:#.-]?\s*([A-Z0-9-]{5,40})\b/i.exec(text)?.[1]||null;
 const identifier=/(?:a\/c|acct?|account|card)\s*(?:no\.?|number)?\s*[:#.-]?\s*([*Xx\d-]{4,24})/i.exec(text)?.[1]||null;
 const maskedIdentifier=identifier?'•••• '+identifier.replace(/\D/g,'').slice(-4):null;
 const balanceMatch=/(?:available\s*)?(?:bal(?:ance)?|avl bal)\s*[:=-]?\s*(?:BDT|Tk\.?)?\s*([\d,]+(?:\.\d{1,2})?)/i.exec(text),balance=balanceMatch?balanceMatch[1].replaceAll(',',''):null;
 if(amountMatch&&balanceMatch&&amountMatch.index>=balanceMatch.index)warnings.push('The amount may be an account balance. Review before saving.');
 let date=null;const iso=/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/.exec(text),local=/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/.exec(text);if(iso)date=iso[1]+'-'+iso[2].padStart(2,'0')+'-'+iso[3].padStart(2,'0');else if(local){date=local[3]+'-'+local[2].padStart(2,'0')+'-'+local[1].padStart(2,'0');if(Number(local[1])<=12&&Number(local[2])<=12&&local[1]!==local[2])warnings.push('Date format is ambiguous; day/month order was assumed.');}
 if(date&&!validDate(date)){warnings.push('The date is invalid.');date=null;}if(!date)warnings.push('Date not recognized. Today is suggested for review.');if(date>today)warnings.push('The detected date is in the future; review it before posting.');
 const transfer=/\b(?:transfer|send money|cash out|cash in|npsb|beftn|repayment|payment received from card)\b/i.test(text),debit=/\b(?:debited|purchase|spent|payment successful|paid)\b/i.test(text),credit=/\b(?:credited|received|deposit)\b/i.test(text);
 const candidates=transfer?['transfer','expense','income']:debit?['expense','transfer']:credit?['income','transfer']:['expense','income','transfer'];warnings.push(transfer?'Movement may be a transfer, loan principal or card payment. Confirm both accounts.':'Debit and credit describe direction, not financial classification. Confirm the type.');
 fields.amount=amount;fields.currency=currency;fields.maskedIdentifier=maskedIdentifier;fields.reference=reference;fields.date=date||today;fields.balance=balance;
 return {provider:source,providerName:SMS_PROVIDERS[source].label,fields,candidates,warnings,confidence:amount&&date&&reference&&currency==='BDT'?'review required':'uncertain',reliableReference:!!reference&&['bkash','nagad','rocket'].includes(source)&&/(?:Trx\s*ID|Txn\s*ID)/i.test(text)};
}
