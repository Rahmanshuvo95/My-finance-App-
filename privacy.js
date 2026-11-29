let hidden=false;try{hidden=globalThis.localStorage?.getItem('ift-balance-hidden')==='yes';}catch{}
export const balancesHidden=()=>hidden;
export const amountInputType=()=>hidden?'password':'number';
export function setBalancesHidden(value){hidden=!!value;try{globalThis.localStorage?.setItem('ift-balance-hidden',hidden?'yes':'no');}catch{}if(typeof window!=='undefined')window.dispatchEvent(new Event('ift:privacy'));}
