import React,{useLayoutEffect,useRef,useState} from 'react';
import {money} from './ledger.js';
import {loanMeta} from './loan-meta.js';
import {reduceMotion} from './motion-navigation.js';
import './transaction-success.css';
const themes={
 expense:['Expense recorded','#c47777'],income:['Income received','#398b72'],transfer:['Transfer complete','#477ab7'],
 borrow:['Loan received','#9670bc'],repay:['Loan repaid','#a08045'],lend:['Loan given','#6186a1'],collect:['Loan collected','#398b72'],
 opening:['Opening balance recorded','#6186a1'],allocate:['Balance assigned','#6186a1'],refund:['Refund recorded','#477ab7'],scheduled:['Scheduled entry recorded','#398b72'],generic:['Transaction recorded','#477ab7']
};
export default function TransactionSuccess({receipt,theme,accounts,onClose}){
 const ref=useRef(null),closeRef=useRef(onClose),[closing,setClosing]=useState(false);
 closeRef.current=onClose;
 const kind=receipt.reversal_of?'refund':loanMeta(receipt)?.action||receipt.type||'generic';
 const payment=receipt.cardPayment;
 const [title,accent]=payment?[payment.edited?'Card Payment Updated':'Card Payment Recorded','#398b72']:themes[kind]||themes.generic;
 const names=[receipt.account_id,receipt.transfer_account_id].filter(Boolean).map(id=>accounts.find(a=>a.id===id)?.name).filter(Boolean);
 useLayoutEffect(()=>{
  const dialog=ref.current;const previous=document.activeElement;
  if(dialog&&!dialog.open){
   try{dialog.showModal();}catch{dialog.setAttribute('open','');}
  }
  const reduced=reduceMotion();
  // Give touch and assistive users enough time to read and dismiss the receipt.
  const visibleMs=6000;
  const start=!reduced?setTimeout(()=>setClosing(true),visibleMs):null;
  const end=setTimeout(()=>closeRef.current(),visibleMs+(reduced?0:270));
  return()=>{clearTimeout(start);clearTimeout(end);if(dialog?.open)dialog.close();if(previous?.isConnected)previous.focus({preventScroll:true});};
 },[]);
 return <dialog ref={ref} className={'ift-success-dialog '+(closing?'ift-success-closing':'')} data-theme={theme} style={{'--receipt-accent':accent}} aria-label={title} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
 <div className="ift-success-body" role="status">
 <div className="ift-success-orb"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 25 L21 34 L37 15"/></svg></div>
 <strong>{title}</strong>
 {receipt.amount!=null&&<div className="ift-success-amount">{money(receipt.amount)}</div>}
 {names.length>0&&<small>{names.join(' → ')}</small>}
 {payment&&<><div className="card-receipt-detail"><small>Previous outstanding <b>{money(payment.outstandingBefore)}</b></small><small>Updated outstanding <b>{money(payment.outstandingAfter)}</b></small>{payment.available!==null&&<small>Available credit <b>{money(payment.available)}</b></small>}</div><small>Recorded in IFT; not bank-confirmed.</small></>}
 <button type="button" className="ift-success-dismiss" onClick={onClose}>Done</button>
 </div></dialog>;
}
