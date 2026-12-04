export const BALANCE_REVEAL_MS=5000;
let hidden=false;
try{hidden=globalThis.localStorage?.getItem('ift-balance-hidden')==='yes';}catch{}
let revealUntil=0,revealTimer=null;
const notify=()=>{if(typeof window!=='undefined')window.dispatchEvent(new Event('ift:privacy'));};
const clearReveal=()=>{clearTimeout(revealTimer);revealTimer=null;revealUntil=0;};
export const balancesRevealing=()=>hidden&&Date.now()<revealUntil;
export const balancesHidden=()=>hidden&&!balancesRevealing();
export const amountInputType=()=>balancesHidden()?'password':'number';
export function concealRevealedBalances(){
 if(!revealUntil)return;
 clearReveal();notify();
}
export function setBalancesHidden(value,{persist=true}={}){
 clearReveal();hidden=!!value;
 if(persist){try{globalThis.localStorage?.setItem('ift-balance-hidden',hidden?'yes':'no');}catch{}}
 notify();
}
export function toggleBalances(){
 if(!balancesHidden()){setBalancesHidden(true);return;}
 revealUntil=Date.now()+BALANCE_REVEAL_MS;
 clearTimeout(revealTimer);
 revealTimer=setTimeout(concealRevealedBalances,BALANCE_REVEAL_MS);
 notify();
}
