import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import { supabaseUrl, supabaseKey } from './config.js';
import { accountTypes, money, cents, balances, totals, validateTransaction, csvCell } from './ledger.js';
import './style.css';
import './premium.css';
import './liquid-glass.css';
import './account-cards.css';
import './branding.css';
import iftLogo from './ift-logo.png';
import {accountBrand} from './account-brand.js';
import cityLogo from './city-bank.webp';
import bkashLogo from './bkash.svg';
import seblLogo from './sebl.png';
import amexLogo from './amex-compact.avif';
import Insights from './Insights.jsx';
import SmartInsight from './SmartInsight.jsx';
import './smart-actions.css';
import {playSound,primeSound,setSoundEnabled as setSoundPreference,setSoundOptions} from './sounds.js';
import {useIOSNavigation} from './useIOSNavigation.js';
import {SHEET_CLOSE_MS,reduceMotion} from './motion-navigation.js';
import { accountLedger, localTransactionDate } from './account-ledger.js';
import { cardAmounts, fundSummary, creditCardPayload } from './card-balances.js';
import AvatarCropper from './AvatarCropper.jsx';

import {LoanPanel,LoanFields,loanEditItem} from './LoanPanel.jsx';
import {isLoanAccount,loanPayload} from './loans.js';
import {loanMeta,loanNote,loanLabel,isLoanOpening} from './loan-meta.js';
import {PinGate,PinSettings} from './PinLock.jsx';
import {createPinFetch} from './pin-session.js';
import './ios-motion.css';
import TransactionSuccess from './TransactionSuccess.jsx';
import {paymentConfirmation} from './finance/card-payments.js';
import {CardPaymentHistory} from './finance/CardPaymentUI.jsx';
import FundLedger from './FundLedger.jsx';
import './fund-ledger.css';
import {intelligence} from './finance/engine.js';
import {useFinancialData} from './finance/store.js';
import {FinanceHome,FinanceAccountsSummary,FinanceActivityExtras,HealthBadge,SmartInsights2,PrivacyButton,MiniIcon} from './finance/FinanceUI.jsx';
import {FinanceToolSheet,CategoryHints} from './finance/FinanceSheet.jsx';
import {duplicateCandidates} from './finance/entry-tools.js';
import {dhakaDate} from './finance/dates.js';
import {balancesHidden,setBalancesHidden,balancePrivacyEnabled,balancesRevealing,concealRevealedBalances} from './privacy.js';
import './ift2.css';
import './aurora.css';
import {WelcomeAuth,useAppearance} from './EntryScreens.jsx';
const db = createClient(supabaseUrl, supabaseKey,{global:{fetch:createPinFetch(supabaseUrl)}});
const today = dhakaDate;
const preview = typeof __IFT_PREVIEW__ !== 'undefined' && __IFT_PREVIEW__;
const demo = preview || new URLSearchParams(location.search).get('demo') === '1';
const icons = {home:<><path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/></>,accounts:<><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 10h18m-5 5h2"/></>,activity:<><path d="M5 4h14v17l-4-2-3 2-3-2-4 2Z"/><path d="M8 8h8M8 12h5"/></>,settings:<><circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1 1 3-2 2 2 2-1 3 3 1 1 3h6l1-3 3-1-1-3 2-2-2-2 1-3-3-1-1-3Z"/></>,plus:<path d="M12 5v14M5 12h14"/>,refresh:<><path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/></>,close:<path d="m6 6 12 12M18 6 6 18"/>,income:<path d="M12 4v16m-6-6 6 6 6-6"/>,expense:<path d="M12 20V4m-6 6 6-6 6 6"/>,transfer:<path d="M3 8h18l-5-5M21 16H3l5 5"/>,check:<path d="m5 12 4 4L19 6"/>,help:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m5.6 5.6 2.8 2.8m7.2 7.2 2.8 2.8m0-12.8-2.8 2.8m-7.2 7.2-2.8 2.8"/></>,download:<><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></>,lock:<><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/></>};
Object.assign(icons,{
 cash:<><rect x="2" y="5" width="20" height="14" rx="3"/><circle cx="12" cy="12" r="3"/><path d="M6 9h.01M18 15h.01"/></>,
 bank:<><path d="m3 8 9-5 9 5M3 21h18M5 10v8m5-8v8m4-8v8m5-8v8M3 8h18"/></>,
 mobile_banking:<><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 5h4m-3 14h2M9 10h6m-3-3v6"/></>,
 credit_card:<><rect x="2" y="4" width="20" height="16" rx="4"/><path d="M2 9h20M6 15h4m5 0h3"/></>,
 savings:<><path d="M5 8h13l2 5h2v4h-3l-1 4h-3l-1-3H9l-1 3H5l-1-5-2-3 3-5Z"/><path d="M8 8V5h4m-3 6h4m4 2h.01"/></>,
 loan:<><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 7h8m-8 4h5m-1 3v5m-2-2 2 2 2-2"/></>,
 receivable:<><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 7h8m-8 4h5m-1 8v-5m-2 2 2-2 2 2"/></>
});
function Icon({name,...props}){return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{icons[name]||icons.accounts}</svg>;}
function AccountLogo({account}) {
 const brand=accountBrand(account),src={city:cityLogo,bkash:bkashLogo,sebl:seblLogo,amex:amexLogo}[brand];
 const [failed,setFailed]=useState(false);
 return <span className={'account-card-logo '+(src&&!failed?'bank-logo':'color-logo')}>{src&&!failed?<img src={src} alt="" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:<Icon name={account.type}/>}</span>;
}
function AccountPicker({accounts,name,value,defaultValue,onChange,placeholder='Select account',ariaLabel,allowAll=false}){
 const [open,setOpen]=useState(false),[localValue,setLocalValue]=useState(defaultValue??'');
 const pickerRef=useRef(null),selectedValue=value!==undefined?value:localValue;
 const selected=accounts.find(account=>account.id===selectedValue);
 useEffect(()=>{const outside=event=>{if(!pickerRef.current?.contains(event.target))setOpen(false);};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[]);
 function choose(next){if(value===undefined)setLocalValue(next);else onChange?.(next);setOpen(false);}
 return <div className="account-picker" ref={pickerRef}>
  {name&&<input type="hidden" name={name} value={selectedValue==='all'?'':selectedValue||''}/>}
  <button type="button" className="account-picker-trigger" aria-label={ariaLabel||selected?.name||placeholder} aria-haspopup="listbox" aria-expanded={open} onClick={()=>setOpen(current=>!current)} onKeyDown={event=>{if(event.key==='Escape')setOpen(false);}}>
   {selected?<AccountLogo account={selected}/>:<span className="account-picker-generic"><Icon name="accounts"/></span>}
   <span className="account-picker-value">{selected?.name||(selectedValue==='all'?'All accounts':placeholder)}</span><span className="account-picker-caret" aria-hidden="true">⌄</span>
  </button>
  {open&&<div className="account-picker-menu" role="listbox" aria-label={ariaLabel||'Choose an account'}>
   {allowAll&&<button type="button" className={'account-picker-option '+(selectedValue==='all'?'selected':'')} role="option" aria-selected={selectedValue==='all'} onClick={()=>choose('all')}><span className="account-picker-generic"><Icon name="accounts"/></span><span>All accounts</span></button>}
   {accounts.map(account=><button type="button" key={account.id} className={'account-picker-option '+(account.id===selectedValue?'selected':'')} role="option" aria-selected={account.id===selectedValue} onClick={()=>choose(account.id)}><AccountLogo account={account}/><span className="account-picker-value">{account.name}</span></button>)}
   {!accounts.length&&<p className="account-picker-empty">No accounts yet.</p>}
  </div>}
 </div>;
}
function billingDateLabel(value){return value?new Date(value+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';}
function daysUntilDate(value){if(!value)return null;const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12),target=new Date(value+'T12:00:00');return Math.round((target-today)/86400000);}
function dueStatusLabel(days){if(days===0)return 'due today';if(days>0)return 'due in '+days+' day'+(days===1?'':'s');const overdue=Math.abs(days);return overdue+' day'+(overdue===1?'':'s')+' overdue';}
function App(){
 const [[privacy],setPrivacy]=useState(()=>[balancesHidden()]),[businessDate,setBusinessDate]=useState(today),[financialTool,setFinancialTool]=useState(null),[duplicateWarning,setDuplicateWarning]=useState(null);
 useEffect(()=>{const update=()=>setPrivacy([balancesHidden()]),storage=e=>{if(e.key==='ift-balance-hidden')setBalancesHidden(e.newValue==='yes',{persist:false});},tick=()=>{if(document.visibilityState==='visible')setBusinessDate(today());else concealRevealedBalances();};window.addEventListener('ift:privacy',update);window.addEventListener('storage',storage);window.addEventListener('pagehide',concealRevealedBalances);document.addEventListener('visibilitychange',tick);const timer=setInterval(tick,60000);return()=>{window.removeEventListener('ift:privacy',update);window.removeEventListener('storage',storage);window.removeEventListener('pagehide',concealRevealedBalances);document.removeEventListener('visibilitychange',tick);clearInterval(timer);};},[]);
 const [online,setOnline]=useState(()=>navigator.onLine);
 useEffect(()=>{const update=()=>setOnline(navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
 const [theme,setTheme]=useAppearance();
 const [soundEnabled,setSoundEnabled]=useState(()=>{try{return localStorage.getItem('ift-sound')!=='off';}catch{return true;}});
 const [soundVolume,setSoundVolume]=useState(()=>{try{const v=localStorage.getItem('ift-sound-volume');return v===null?35:Math.max(0,Math.min(100,Number(v)||0));}catch{return 35;}});
 const [tapSound,setTapSound]=useState(()=>{try{return localStorage.getItem('ift-tap-sound')!=='off';}catch{return true;}});
 const [successSound,setSuccessSound]=useState(()=>{try{return localStorage.getItem('ift-success-sound')!=='off';}catch{return true;}});
 useEffect(()=>{setSoundOptions({volume:soundVolume/100,tap:tapSound,success:successSound});try{localStorage.setItem('ift-sound-volume',String(soundVolume));localStorage.setItem('ift-tap-sound',tapSound?'on':'off');localStorage.setItem('ift-success-sound',successSound?'on':'off');}catch{}},[soundVolume,tapSound,successSound]);
 useEffect(()=>{
  setSoundPreference(soundEnabled);
  const prime=event=>{if(soundEnabled&&event.isTrusted)primeSound();};
  const tap=event=>{if(soundEnabled&&event.isTrusted&&event.target instanceof Element&&event.target.closest('button,select,summary,input[type=checkbox],input[type=radio],[role=button]')&&!event.target.closest(':disabled,[aria-disabled=true]'))playSound();};
  document.addEventListener('pointerdown',prime,true);document.addEventListener('keydown',prime,true);document.addEventListener('click',tap);
  return()=>{document.removeEventListener('pointerdown',prime,true);document.removeEventListener('keydown',prime,true);document.removeEventListener('click',tap);setSoundPreference(false);};
 },[soundEnabled]);
 useEffect(()=>{const outside=event=>{if(!quickAddRef.current?.contains(event.target))setQuickAddOpen(false);};const escape=event=>{if(event.key==='Escape')setQuickAddOpen(false);};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[]);
 const [session,setSession]=useState(null),[boot,setBoot]=useState(!demo),[view,setView]=useState('home');const [profileMenuOpen,setProfileMenuOpen]=useState(false),[profileBusy,setProfileBusy]=useState(false),[avatarUrl,setAvatarUrl]=useState(''),[avatarBusy,setAvatarBusy]=useState(false),[avatarFile,setAvatarFile]=useState(null),[avatarError,setAvatarError]=useState('');
 const profileAreaRef=useRef(null);
 useEffect(()=>{
  if(!profileMenuOpen)return;
  const outside=event=>{if(profileAreaRef.current&&!profileAreaRef.current.contains(event.target))setProfileMenuOpen(false);};
  const escape=event=>{if(event.key==='Escape'){setProfileMenuOpen(false);profileAreaRef.current?.querySelector('.profile-trigger')?.focus();}};
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape);};
 },[profileMenuOpen]);
 const navigation=useIOSNavigation(setView),navigate=navigation.navigate;
 const [selectedAccountId,setSelectedAccountId]=useState(null),[closing,setClosing]=useState(false),[quickAddOpen,setQuickAddOpen]=useState(false);
 const quickAddRef=useRef(null);
 const closeTimer=useRef(null);
 const [accounts,setAccounts]=useState([]),[transactions,setTransactions]=useState([]),[loading,setLoading]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[modal,setModal]=useState(null),[saving,setSaving]=useState(false),[deleting,setDeleting]=useState(false),[deleteConfirmation,setDeleteConfirmation]=useState(false);
 const [resetOpen,setResetOpen]=useState(false),[resetPhrase,setResetPhrase]=useState(''),[resetPassword,setResetPassword]=useState(''),[resetBusy,setResetBusy]=useState(false);
 const [month,setMonth]=useState(today().slice(0,7)),[search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[accountFilter,setAccountFilter]=useState('all');
 const sessionRef=useRef(null),requestRef=useRef(0),saveRef=useRef(false),dialogRef=useRef(null),previousFocus=useRef(null);
 const financial=useFinancialData({db,demo,uid:session?.user.id,accounts,transactions,setTransactions,reload:load});
 const financialState=useMemo(()=>intelligence({accounts,transactions,items:financial.items,events:financial.events,preferences:{...financial.preferences,planning_confirmed:financial.ready&&financial.preferences.planning_confirmed},today:businessDate}),[accounts,transactions,financial.items,financial.events,financial.preferences,financial.ready,businessDate]);
 const openFinancialEntry=(kind,item)=>{setFinancialTool(null);open(kind,item);};
 const [successReceipt,setSuccessReceipt]=useState(null),receiptSequence=useRef(0);
 const transactionCommitted=(payload,receipt)=>{if(receipt?.replayed)return;setSuccessReceipt({payload:payload||{},key:++receiptSequence.current});if(soundEnabled){try{playSound('success');}catch{}}setNotice(demo?'Saved in this demo session only.':'Saved to your account.');};
 const authenticated=demo||!!session;
 useEffect(()=>{
  if(demo){setAccounts([{id:'demo-cash',name:'Everyday cash',type:'cash',opening_balance:15000},{id:'demo-bank',name:'City Bank',type:'bank',opening_balance:42000},{id:'demo-card',name:'SEBL Credit Card',type:'credit_card',opening_balance:-8500,credit_limit:100000},{id:'demo-bkash',name:'bKash',type:'mobile_banking',opening_balance:4800},{id:'demo-amex',name:'City Bank Amex',type:'credit_card',opening_balance:-2500,credit_limit:50000},{id:'demo-receivable',name:'Loan Receivable',type:'receivable',opening_balance:0},{id:'demo-loan',name:'Loan Payable',type:'loan',opening_balance:0},{id:'demo-savings',name:'Savings',type:'savings',opening_balance:10000}]);setTransactions([['income','Salary',51000,'demo-bank'],['income','Business',12000,'demo-bank'],['expense','Food & drinks',8200,'demo-cash'],['expense','Shopping',6500,'demo-card'],['expense','Transport',3200,'demo-cash'],['expense','Bills',4500,'demo-bank'],['expense','Family',5000,'demo-bank']].map(([type,category,amount,account_id],i)=>({id:'demo-'+i,type,category,amount,account_id,transaction_date:today().slice(0,8)+String(Math.min(Number(today().slice(-2)),[1,12,4,9,16,21,26][i])).padStart(2,'0'),note:'Demo '+category})).concat([{"id":"loan-demo-0","type":"transfer","amount":10000,"account_id":"demo-bank","transfer_account_id":"demo-receivable","category":"Loan transfer","note":"[IFT-LOAN:1]{\"loanId\":\"demo-receivable\",\"person\":\"Rahim\",\"action\":\"lend\"}\n"},{"id":"loan-demo-1","type":"transfer","amount":5000,"account_id":"demo-bank","transfer_account_id":"demo-receivable","category":"Loan transfer","note":"[IFT-LOAN:1]{\"loanId\":\"demo-receivable\",\"person\":\"Karim\",\"action\":\"lend\"}\n"},{"id":"loan-demo-2","type":"transfer","amount":3000,"account_id":"demo-receivable","transfer_account_id":"demo-bkash","category":"Loan transfer","note":"[IFT-LOAN:1]{\"loanId\":\"demo-receivable\",\"person\":\"Rahim\",\"action\":\"collect\"}\n"},{"id":"loan-demo-3","type":"transfer","amount":20000,"account_id":"demo-loan","transfer_account_id":"demo-bank","category":"Loan transfer","note":"[IFT-LOAN:1]{\"loanId\":\"demo-loan\",\"person\":\"Hasan\",\"action\":\"borrow\"}\n"},{"id":"loan-demo-4","type":"transfer","amount":5000,"account_id":"demo-bank","transfer_account_id":"demo-loan","category":"Loan transfer","note":"[IFT-LOAN:1]{\"loanId\":\"demo-loan\",\"person\":\"Hasan\",\"action\":\"repay\"}\n"}].map(t=>({...t,transaction_date:today()}))));return;}
  let alive=true,sessionResolved=false;
  const bootTimer=setTimeout(()=>{if(alive&&!sessionResolved){setError('Session is taking longer than expected. Please sign in again.');setBoot(false);}},12000);
  db.auth.getSession().then(({data,error})=>{sessionResolved=true;if(alive){if(error)setError(error.message);else setError('');sessionRef.current=data.session;setSession(data.session);setBoot(false);}}).catch(()=>{sessionResolved=true;if(alive){setError('Could not restore your saved session. Please sign in again.');setBoot(false);}}).finally(()=>clearTimeout(bootTimer));
  const {data:{subscription}}=db.auth.onAuthStateChange((_event,s)=>{sessionRef.current=s;setSession(s);setBoot(false);if(!s){requestRef.current++;setAccounts([]);setTransactions([]);}});
  return()=>{alive=false;clearTimeout(bootTimer);subscription.unsubscribe();};
 },[]);
 async function load(){
  if(demo||!sessionRef.current)return;
  const uid=sessionRef.current.user.id,request=++requestRef.current;setLoading(true);setError('');
  try{
   const a=await db.from('accounts').select('*').eq('user_id',uid).order('created_at');if(a.error)throw a.error;
   let all=[];
   for(let offset=0;;offset+=1000){const t=await db.from('transactions').select('*').eq('user_id',uid).order('transaction_date',{ascending:false}).order('id',{ascending:false}).range(offset,offset+999);if(t.error)throw t.error;all.push(...t.data);if(t.data.length<1000)break;}
   if(request===requestRef.current&&sessionRef.current?.user.id===uid){setAccounts(a.data);setTransactions(all);await financial.refresh();}
  }catch(e){if(request===requestRef.current)setError(e.message||'Could not load your data. Try again.');}
  finally{if(request===requestRef.current)setLoading(false);}
 }
 useEffect(()=>{if(session?.user.id)load();},[session?.user.id]);function chooseAvatar(e){const input=e.currentTarget,file=input.files?.[0];input.value='';if(!file)return;setAvatarError('');if(!file.type.startsWith('image/')){setAvatarError('Choose an image file.');return;}if(file.size>20*1024*1024){setAvatarError('Choose a photo smaller than 20 MB.');return;}setAvatarFile(file);}async function saveAvatarCrop(blob){setAvatarError('');if(!(blob instanceof Blob)||!['image/webp','image/jpeg'].includes(blob.type)){setAvatarError('This browser could not prepare the photo. Try again.');return;}if(blob.size>2*1024*1024){setAvatarError('The cropped photo is still over 2 MB. Zoom in closer and try again.');return;}setAvatarBusy(true);try{if(demo)throw new Error('Sign in to update your profile picture.');const user=sessionRef.current?.user;if(!user)throw new Error('Please sign in again.');const extension=blob.type==='image/webp'?'webp':'jpg',path=user.id+'/avatar.'+extension;const {error:uploadError}=await db.storage.from('ift-avatars').upload(path,blob,{upsert:true,contentType:blob.type,cacheControl:'3600'});if(uploadError)throw uploadError;const {data,error}=await db.auth.updateUser({data:{avatar_path:path}});if(error)throw error;sessionRef.current={...sessionRef.current,user:data.user};setSession(sessionRef.current);const {data:signed,error:signedError}=await db.storage.from('ift-avatars').createSignedUrl(path,3600);if(signedError)throw signedError;setAvatarUrl(signed.signedUrl);setAvatarFile(null);setAvatarError('');setNotice('Profile picture updated.');}catch(error){setAvatarError(error.message||'Could not update your profile picture.');}finally{setAvatarBusy(false);}}async function updateProfile(e){e.preventDefault();setError('');setProfileBusy(true);const display=String(new FormData(e.currentTarget).get('display_name')||'').trim();try{if(!display)throw new Error('Enter your name.');if(demo)throw new Error('Sign in to update your profile.');const {data,error}=await db.auth.updateUser({data:{full_name:display}});if(error)throw error;setSession(current=>current?{...current,user:data.user}:current);setNotice('Profile updated.');}catch(error){setError(error.message||'Could not update your profile.');}finally{setProfileBusy(false);}}async function signOut(){setProfileMenuOpen(false);if(demo){location.href='/';return;}const {error}=await db.auth.signOut();if(error)setError(error.message);}
 useEffect(()=>{const reload=()=>{if(document.visibilityState==='visible')load();};document.addEventListener('visibilitychange',reload);window.addEventListener('online',reload);return()=>{document.removeEventListener('visibilitychange',reload);window.removeEventListener('online',reload);};},[]);
 useEffect(()=>{
  if(!modal)return;
  const dialog=dialogRef.current;previousFocus.current=document.activeElement;dialog?.showModal();
  return()=>{dialog?.close();if(previousFocus.current?.isConnected)previousFocus.current.focus();};
 },[!!modal]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),4500);return()=>clearTimeout(timer);},[notice]);
 const values=balances(accounts,transactions);const displayName=demo?'Demo preview':(session?.user.user_metadata?.full_name||session?.user.email?.split('@')[0]||'Your profile');const initials=displayName.split(/[\s.@_-]+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase();useEffect(()=>{let active=true;const path=session?.user.user_metadata?.avatar_path;if(!session?.user.id||!path){setAvatarUrl('');return()=>{active=false;};}db.storage.from('ift-avatars').createSignedUrl(path,3600).then(({data,error})=>{if(active)setAvatarUrl(error?'':data?.signedUrl||'');});return()=>{active=false;};},[session?.user.id,session?.user.user_metadata?.avatar_path]);
 const funds=fundSummary(accounts,values);
 const summary=totals(transactions,month),accountName=id=>accounts.find(a=>a.id===id)?.name||'Account';
 const transactionType=t=>t.reversal_of?(transactions.find(r=>r.id===t.reversal_of)?.type||t.type):isLoanOpening(t)?'adjustment':t.type;
 const rows=transactions.filter(t=>t.transaction_date.slice(0,7)===month&&(filter==='all'||transactionType(t)===filter)&&(accountFilter==='all'||t.account_id===accountFilter||t.transfer_account_id===accountFilter)&&`${loanLabel(t)} ${t.category||''} ${accountName(t.account_id)}`.toLowerCase().includes(search.toLowerCase()));
 const categories=Object.entries(transactions.filter(t=>t.type==='expense'&&!isLoanOpening(t)&&t.transaction_date.slice(0,7)===month).reduce((out,t)=>{out[t.category||'Other']=(out[t.category||'Other']||0)+cents(t.amount);return out;},{})).sort((a,b)=>b[1]-a[1]);
  const monthRecords=transactions.filter(t=>t.transaction_date.slice(0,7)===month&&!isLoanOpening(t));
  const homeInsight=summary.income||summary.expense?(summary.income>summary.expense?`You are ${money(summary.income-summary.expense)} ahead this month.`:summary.expense>summary.income?`Spending is ${money(summary.expense-summary.income)} above income this month.`:'Income and spending are balanced this month.'):'Add a transaction to see your monthly money trend.';
  const liquidAccounts=accounts.filter(a=>['cash','bank','mobile_banking'].includes(a.type)).map(a=>({name:a.name,balance:values[a.id]||0})).sort((a,b)=>b.balance-a.balance);
  const accountsInsight=liquidAccounts[0]?.balance>0?`${liquidAccounts[0].name} holds your largest available balance: ${money(liquidAccounts[0].balance)}.`:accounts.length?`Available funds across cash, bank and mobile accounts: ${money(funds.available)}.`:'Add an account to start seeing where your money is held.';
  const cardPayments=accounts.filter(a=>a.type==='credit_card'&&a.next_payment_due_date&&Number(a.statement_due_amount)>0).map(a=>({...a,daysUntilDue:daysUntilDate(a.next_payment_due_date)}));
  const upcomingCardPayment=cardPayments.filter(a=>a.daysUntilDue>=0).sort((a,b)=>a.daysUntilDue-b.daysUntilDue)[0]||cardPayments.filter(a=>a.daysUntilDue<0).sort((a,b)=>b.daysUntilDue-a.daysUntilDue)[0]||null;
  const activityInsight=categories.length?`Your top expense category this month is ${categories[0][0]} (${money(categories[0][1]/100)}).`:monthRecords.length?`${monthRecords.length} transactions logged this month; no expenses recorded yet.`:'No transactions recorded this month yet.';
 function open(kind,item){
  setDeleteConfirmation(false);
  if(kind==='transaction'&&item?.type==='transfer'&&!loanMeta(item)){
   const loan=accounts.find(a=>isLoanAccount(a)&&(a.id===item.account_id||a.id===item.transfer_account_id));
   const cashId=item.account_id===loan?.id?item.transfer_account_id:item.account_id;
   if(loan&&accounts.some(a=>a.id===cashId&&['cash','bank','mobile_banking'].includes(a.type))){
    const outward=item.account_id===loan.id,action=loan.type==='receivable'?(outward?'collect':'lend'):(outward?'borrow':'repay');
    item={...item,id:item.id,created_at:item.created_at,loan_id:loan.id,action,cash_id:cashId,person:'',amount:item.amount,note:item.note||'',transaction_date:item.transaction_date};kind='loanTransaction';
   }
  }
  if(kind==='transaction'&&loanMeta(item||{})){item=loanEditItem(item);kind='loanTransaction';}
  clearTimeout(closeTimer.current);
  setClosing(false);
  setError('');
  if(kind==='transaction' && !item?.type) kind='chooseTransaction';
  setDuplicateWarning(null);setModal({kind,item,requestId:crypto.randomUUID()});
 }
 function dismissModal(){
  setClosing(true);
  closeTimer.current=setTimeout(()=>{if(dialogRef.current?.open)dialogRef.current.close();setModal(null);setClosing(false);setError('');},reduceMotion()?0:SHEET_CLOSE_MS);
 }
 function close(){if(!saveRef.current) dismissModal();}
 useEffect(()=>()=>clearTimeout(closeTimer.current),[]);
 async function save(e){
  e.preventDefault();if(!navigator.onLine&&!demo){setError('Reconnect before saving. No changes have been submitted.');return;}if(saveRef.current||closing)return;
  if(soundEnabled)primeSound();
  saveRef.current=true;setSaving(true);setError('');
  const f=Object.fromEntries(new FormData(e.currentTarget)),existing=modal.item?.id?modal.item:null;
  try{
   let payload;
   if(modal.kind==='loanTransaction'){
    payload=loanPayload(f,accounts,transactions,values,existing);
   }else if(modal.kind==='account'){
    if(!f.name.trim())throw new Error('Enter an account name.');
    payload={name:f.name.trim(),type:f.type,opening_balance:cents(f.opening_balance||'0')/100,credit_limit:null};
    if(f.type==='credit_card') {
      Object.assign(payload, creditCardPayload(f.available_limit, f.outstanding, existing, values[existing?.id] || 0));
      if(f.last_billing_date&&f.next_cycle_end_date&&f.next_cycle_end_date<=f.last_billing_date)throw new Error('The next cycle end must be after the last billing date.');
      if(f.last_billing_date&&f.next_payment_due_date&&f.next_payment_due_date<f.last_billing_date)throw new Error('The payment due date cannot be before the last billing date.');
      if(Number(f.statement_due_amount||0)>0&&!f.next_payment_due_date)throw new Error('Add the payment due date for the statement amount.');
      Object.assign(payload,{last_billing_date:f.last_billing_date||null,next_cycle_end_date:f.next_cycle_end_date||null,next_payment_due_date:f.next_payment_due_date||null,statement_due_amount:cents(f.statement_due_amount||'0')/100});
    }else{
      Object.assign(payload,{last_billing_date:null,next_cycle_end_date:null,next_payment_due_date:null,statement_due_amount:0});
    }
   }else{
    payload={type:f.type,account_id:f.account_id,transfer_account_id:f.type==='transfer'?f.transfer_account_id:null,amount:cents(f.amount)/100,category:f.type==='transfer'?'Transfer':(f.category.trim()||'Other'),note:f.note.trim(),transaction_date:existing?.transaction_date || f.transaction_date || modal.item?.transaction_date || today()};
    validateTransaction(payload);
    if([payload.account_id,payload.transfer_account_id].some(id=>accounts.some(a=>a.id===id&&isLoanAccount(a))))throw Error('Open the loan account and use its lending, borrowing or return buttons to keep person balances correct.');
   }
   const table=modal.kind==='account'?'accounts':'transactions';
   if(table==='transactions'){
    for(const field of ['external_reference','reference_source','reliable_reference','reversal_of','goal_id','planning_item_id'])if(modal.item?.[field]!=null)payload[field]=modal.item[field];
    const matches=duplicateCandidates({...payload,id:existing?.id},transactions);
    if(!payload.reversal_of&&matches.length&&!f.duplicate_confirmed){setDuplicateWarning(matches[0]);return;}
    const cardPayment=paymentConfirmation(payload,accounts,transactions,existing);
    const receipt=await financial.postTransaction(payload,modal.requestId,existing);
    transactionCommitted(cardPayment?{...payload,cardPayment}:payload,receipt);
   }else if(demo){setAccounts(old=>existing?old.map(x=>x.id===existing.id?{...x,...payload}:x):[{...payload,id:crypto.randomUUID(),created_at:new Date().toISOString()},...old]);}
   else{const uid=sessionRef.current?.user.id;if(!uid)throw new Error('Please sign in again.');const q=existing?db.from(table).update(payload).eq('id',existing.id).eq('user_id',uid).select('id'):db.from(table).insert({...payload,user_id:uid}).select('id');const result=await q;if(result.error)throw result.error;if(result.data?.length!==1)throw new Error('The account could not be saved.');await load();}
   
   dismissModal();setNotice(demo?'Saved in this demo session only.':'Saved to your account.');
  }catch(e){setError(e.message||'Could not save. Please try again.');}
  finally{saveRef.current=false;setSaving(false);}
 }
 function exportCsv(){
  const data=[['Date','Type','Account','Destination','Category','Amount BDT','Note','Original transaction','Bank reference'],...rows.map(t=>[t.transaction_date,t.reversal_of?transactionType(t)+' reversal':transactionType(t),accountName(t.account_id),t.transfer_account_id?accountName(t.transfer_account_id):'',t.category,t.amount,loanMeta(t)?loanLabel(t)+" "+loanNote(t):t.note,t.reversal_of||'',t.external_reference||''])];
  const url=URL.createObjectURL(new Blob(['\ufeff'+data.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}));
  const a=document.createElement('a');a.href=url;a.download=`ift-transactions-${month}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function accountList(){
  return accounts.length?<div className="account-cards" aria-label="Your accounts">{accounts.map(account=>{const card=cardAmounts(account,values[account.id]),brand=accountBrand(account);return <button type="button" className={'account-card brand-'+brand} key={account.id} aria-label={'Open ledger for '+account.name} onClick={()=>{setSelectedAccountId(account.id);navigate('ledger');}}><AccountLogo account={account}/><span className="account-list-copy"><strong>{account.name}</strong><small>{accountTypes[account.type]}</small></span><span className="account-list-value"><strong className={values[account.id]<0?'negative':''}>{money(values[account.id])}</strong>{account.type==='credit_card'&&<small>Credit {card.available===null?'not set':money(card.available)}</small>}</span><MiniIcon name="arrow"/></button>;})}</div>:<Empty title="Add your first account" text="Keep cash, bank accounts and cards together." button="Add account" onClick={()=>open('account')}/>;
 }
 function canDeleteTransaction(item){
  const timestamp=Date.parse(item?.created_at||(demo&&item?.transaction_date?item.transaction_date+'T12:00:00':''));
  const age=Date.now()-timestamp;
  return Number.isFinite(timestamp)&&age>=0&&age<=7*24*60*60*1000;
 }
 async function deleteCurrentTransaction(){
  if(deleting||!modal?.item?.id||!canDeleteTransaction(modal.item))return;
  if(!deleteConfirmation)return;
  setDeleting(true);setError('');
  try{
   if(demo){
    financial.removeDemoTransaction(modal.item.id);setTransactions(old=>old.filter(row=>row.id!==modal.item.id));
   }else{
    const uid=sessionRef.current?.user.id;if(!uid)throw new Error('Please sign in again.');
    const {data,error}=await db.from('transactions').delete().eq('id',modal.item.id).eq('user_id',uid).select('id');
    if(error)throw error;if(data?.length!==1)throw new Error('The transaction could not be deleted. Refresh and try again.');
    setTransactions(old=>old.filter(row=>row.id!==modal.item.id));await financial.refresh();
   }
   dismissModal();setNotice('Transaction deleted and balances updated.');
  }catch(error){setError(error.message||'Could not delete this transaction.');}
  finally{setDeleting(false);}
 }
 async function resetFinancialData(e){
  e.preventDefault();if(resetBusy)return;
  if(resetPhrase.trim()!=='RESET'){setError('Type RESET exactly to confirm.');return;}
  setResetBusy(true);setError('');
  try{
   if(demo){
   }else{
    const user=sessionRef.current?.user;
    if(!user?.email||!user?.id)throw new Error('Please sign in again before resetting your data.');
    const {data:verified,error:authError}=await db.auth.signInWithPassword({email:user.email,password:resetPassword});
    if(authError||!verified?.user)throw new Error('Password did not match. Please try again.');
    if(verified.user.id!==user.id)throw new Error('The signed-in account changed. Refresh and try again.');
    sessionRef.current=verified.session;setSession(verified.session);
    const {error:resetError}=await db.rpc('reset_my_financial_data');
    if(resetError)throw resetError;
   }
   setTransactions([]);setAccounts(old=>old.map(account=>({...account,opening_balance:0})));
   if(demo)financial.resetDemoPlanning();setSelectedAccountId(null);navigate('accounts');setResetOpen(false);setResetPhrase('');setResetPassword('');setNotice('Transactions cleared and account balances reset. Your accounts are still here.');
  }catch(error){setError(error.message||'Could not reset your financial data.');}
  finally{setResetBusy(false);}
 }
 function transactionList(list){return list.length?<div className="list">{list.map(t=><button className="transaction-row" key={t.id} onClick={()=>open('transaction',t)}><span className={`transaction-icon ${t.type}`}><Icon name={t.type}/></span><span className="row-label"><strong>{loanLabel(t)}</strong><small>{accountName(t.account_id)}{t.type==='transfer'?` → ${accountName(t.transfer_account_id)}`:''} · {new Date(t.transaction_date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'})}</small></span><strong className={t.type==='income'?'positive':''}>{t.type==='income'?'+':t.type==='expense'?'−':''}{money(t.amount)}</strong></button>)}</div>:<Empty title="A fresh start" text="Your transactions for this month will appear here." button={null}/>;}
 if(boot)return <main className="boot"><div className="brand-mark"><img src={iftLogo} alt="IFT"/></div><p>Opening your money space…</p></main>;
 if(!authenticated)return <Auth error={error} setError={setError}/>;
 function renderQuickAdd(){return <div className="quick-add" ref={quickAddRef}><div className="quick-add-menu" id="quick-add-menu" role="menu" aria-label="Add transaction" hidden={!quickAddOpen}>{['expense','income','transfer'].map(type=><button type="button" role="menuitem" key={type} className={'quick-add-item '+type} disabled={type==='transfer'&&accounts.length<2} onClick={()=>{setQuickAddOpen(false);if(!accounts.length){open('account');return;}if(type==='transfer'&&accounts.length<2){setError('Add another account to make a transfer.');return;}open('transaction',{type,account_id:view==='ledger'?selectedAccountId:undefined});}}><span className={'transaction-icon '+type}><Icon name={type}/></span><span>{type[0].toUpperCase()+type.slice(1)}</span></button>)}</div><button type="button" className={'quick-add-button '+(quickAddOpen?'active':'')} aria-label={quickAddOpen?'Close add menu':'Add a transaction'} aria-expanded={quickAddOpen} aria-controls="quick-add-menu" onClick={()=>setQuickAddOpen(value=>!value)}><Icon name={quickAddOpen?'close':'plus'}/><span className="quick-add-label">{quickAddOpen?'Close':'Add'}</span></button></div>;}
 return <div className="app-shell ift2-shell">
  <aside className="sidebar"><a className="brand" href="/" aria-label="IFT home"><span className="brand-mark"><img src={iftLogo} alt="IFT"/></span><span>My money,<br/><b>simply.</b></span></a><nav aria-label="Main navigation">{[['home','Home'],['accounts','Accounts'],['activity','Activity']].map(([id,label])=><button key={id} className={view===id?'nav-item active':'nav-item'} onClick={()=>navigate(id)} aria-current={view===id?'page':undefined}><Icon name={id}/><span>{label}</span></button>)}</nav><div className="sidebar-foot"><Icon name="lock"/><p>Your money.<br/>Your private space.</p></div></aside>
  <main className="main" key={view} data-motion={navigation.mode} data-view={view}>
   {demo&&<div className="demo-banner">{preview?"IFT 2 Preview · Sample data":"Demo preview · Sample data"} <a href={preview?"https://instant-financial-tracker.vercel.app/":"/"}>{preview?"Open live app":"Sign in"}</a></div>}
   <header className="page-header"><div><div className="header-brand"><img src={iftLogo} alt="IFT"/><span><b>IFT</b><small>Instant Financial Tracker</small></span></div><h1>{({home:'Home',accounts:'Accounts',activity:'Activity',settings:'Settings',fundLedger:'Available Fund Ledger',ledger:accountName(selectedAccountId)})[view]}</h1><p className="subtitle">{({home:'Your everyday money, in one calm place.',accounts:'Cash, cards, savings and everything in between.',activity:'Know what came in and where it went.',settings:'A simple space. Entirely yours.',fundLedger:'Understand every movement of available money.',ledger:'Account ledger'})[view]}</p></div><div className="header-actions">{view==='home'&&<PrivacyButton hidden={privacy} revealing={balancesRevealing()}/>}<button type="button" className="icon-button calendar-button" aria-label="Financial calendar" onClick={()=>setFinancialTool({kind:"calendar"})}><MiniIcon name="bell"/>{financialState.insights.some(i=>i.priority<=1)&&<span className="notification-dot"/>}</button><button className="icon-button refresh" hidden={demo} onClick={load} disabled={loading||demo} aria-label="Refresh accounts"><Icon name="refresh" className={loading?'spinning':''}/></button><a className="help-link" href="mailto:rahman.shuvo95@gmail.com" aria-label="Help and support"><Icon name="help"/><span>Help</span></a><div className="profile-area" ref={profileAreaRef} onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setProfileMenuOpen(false);}}><button type="button" className="profile-trigger" aria-label="Open profile menu" aria-expanded={profileMenuOpen} onClick={()=>setProfileMenuOpen(value=>!value)}><span className="profile-avatar">{avatarUrl?<img src={avatarUrl} alt="Profile"/>:initials}</span><span className="profile-trigger-name">{displayName}</span><span className="profile-caret" aria-hidden="true">⌄</span></button>{profileMenuOpen&&<div className="profile-menu"><div className="profile-menu-identity"><span className="profile-avatar large">{avatarUrl?<img src={avatarUrl} alt="Profile"/>:initials}</span><span className="profile-identity-text"><span className="profile-identity-heading"><strong>{displayName}</strong></span><small>{demo?'Sample data · temporary':session?.user.email}</small></span></div><button type="button" className="profile-menu-item" onClick={()=>{navigate('settings');setProfileMenuOpen(false);}}><Icon name="settings"/><span><strong>App Settings</strong><small>Appearance and preferences</small></span></button><a className="profile-menu-item" href="/recover.html"><Icon name="refresh"/><span><strong>Update App</strong><small>Refresh app files safely</small></span></a><button type="button" className="profile-menu-item" aria-label={theme==='light'?'Use Midnight mode':'Use Aurora mode'} onClick={()=>{setTheme(theme==='light'?'dark':'light');setProfileMenuOpen(false);}}><MiniIcon name="eye"/><span><strong>{theme==='light'?'Use Midnight mode':'Use Aurora mode'}</strong><small>Switch the app appearance</small></span></button><div className="profile-menu-divider"/><button type="button" className="profile-menu-item logout" onClick={signOut}><Icon name="close"/><span><strong>Log out</strong></span></button></div>}</div></div></header>
   {!online&&<div className="alert" role="status">You are offline. Reconnect to load and save your financial records. Displayed balances may be from your last refresh.</div>}
   {error&&!modal&&<div role="alert" className="alert">{error}<button onClick={load}>Try again</button></div>}
   {notice&&<div className="toast" role="status"><Icon name="check"/>{notice}</div>}
   {error&&!modal&&!accounts.length&&view==='home'&&<section className="panel"><h2>Your balances could not be loaded</h2><p>Reconnect and tap Refresh. Your saved accounts have not been reset.</p></section>}
   {loading&&!accounts.length&&<p role="status" className="muted">Loading your accounts…</p>}
   {financial.error&&!demo&&<p className="planning-status" role="status">{financial.error}</p>}
   {view==='home'&&<FinanceHome mainBalanceHidden={privacy} state={financialState} month={month} onMonth={setMonth} onTool={setFinancialTool} onNavigate={navigate} onFundLedger={()=>navigate('fundLedger')} quickAdd={renderQuickAdd()}/> }
   {view==='fundLedger'&&<FundLedger accounts={accounts} transactions={transactions} onBack={()=>navigate('home')} onTransaction={row=>open('transaction',row)}/>}
   {view==='accounts'&&<><FinanceAccountsSummary state={financialState} onTool={setFinancialTool}/><div className="toolbar"><p className="muted">{accounts.length} accounts · Available fund to use {money(funds.available)}</p><button className="primary" onClick={()=>open('account')}><Icon name="plus"/>Add account</button></div>{accountList()}<HealthBadge state={financialState} onClick={()=>setFinancialTool({kind:"health"})}/><SmartInsights2 state={financialState} page="accounts" onTool={setFinancialTool} onNavigate={navigate}/><p className="help-note">Tap any account card to open its ledger and account options.</p></>}
   {view==='ledger'&&isLoanAccount(accounts.find(a=>a.id===selectedAccountId))&&<LoanPanel key={selectedAccountId} account={accounts.find(a=>a.id===selectedAccountId)} transactions={transactions} balance={values[selectedAccountId]} accountName={accountName} onBack={()=>navigate('accounts')} onEdit={()=>open('account',accounts.find(a=>a.id===selectedAccountId))} onOpen={(action,person)=>open('loanTransaction',{loan_id:selectedAccountId,action,person,transaction_date:today()})} onTransaction={row=>open('transaction',row)}/>}
   {view==='ledger'&&!isLoanAccount(accounts.find(a=>a.id===selectedAccountId))&&accounts.find(account=>account.id===selectedAccountId)&&<AccountLedger card={financialState.cards.find(c=>c.account.id===selectedAccountId)} accounts={accounts} account={accounts.find(account=>account.id===selectedAccountId)} transactions={transactions} balance={values[selectedAccountId]} accountName={accountName} onBack={()=>navigate('accounts')} onEdit={()=>open('account',accounts.find(account=>account.id===selectedAccountId))} onTransaction={row=>open('transaction',row)} onAdd={()=>open('chooseTransaction',{account_id:selectedAccountId})}/>}
   {view==='activity'&&<><div className="toolbar activity-toolbar"><input className="search" type="search" placeholder="Search transactions" aria-label="Search transactions" value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="activity-type-tabs" role="group" aria-label="Transaction type">{["all","income","expense","transfer"].map(type=><button type="button" key={type} aria-pressed={filter===type} onClick={()=>setFilter(type)}>{type[0].toUpperCase()+type.slice(1)}</button>)}</div><div className="filters activity-filters"><input type="month" aria-label="Transaction month" value={month} onChange={e=>setMonth(e.target.value)}/><select aria-label="Transaction type" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All types</option><option value="income">Income</option><option value="expense">Expense</option><option value="transfer">Transfer</option></select><AccountPicker accounts={accounts} value={accountFilter} onChange={setAccountFilter} placeholder="All accounts" ariaLabel="Filter by account" allowAll/><button className="secondary" onClick={exportCsv} disabled={!rows.length}><Icon name="download"/>Export CSV</button></div>{transactionList(rows)}<FinanceActivityExtras state={financialState} onTool={setFinancialTool} onExport={exportCsv}/><SmartInsights2 state={financialState} page="activity" onTool={setFinancialTool} onNavigate={navigate}/><p className="help-note">{rows.length} transactions in this view. Tap any entry to edit it.</p></>}
   {view==='settings'&&<><section className="panel settings-panel"><h2>App update & cache</h2><p>Reload the latest app files without deleting your accounts, transactions or sign-in. Save any open entry before continuing.</p><a className="secondary" href="/recover.html">Update App / Clear Cache</a></section><section className="panel settings-panel"><h2>Financial planning</h2><button className="primary" onClick={()=>setFinancialTool({kind:'preferences'})}>Planning preferences</button><button className="secondary" onClick={()=>setFinancialTool({kind:'tools'})}>All financial tools</button></section><section className="panel settings-panel"><h2>Balance Privacy</h2><p className="muted">Hide only the Available Fund to Use total on Home.</p><label><input type="checkbox" checked={balancePrivacyEnabled()} onChange={e=>setBalancesHidden(e.target.checked)}/> Hide main balance</label></section><PinSettings/><section className="panel settings-panel"><h2>Your profile</h2><div className="avatar-settings-row"><span className="profile-avatar large">{avatarUrl?<img src={avatarUrl} alt="Profile"/>:initials}</span><label className="avatar-upload">{avatarBusy?'Uploading…':'Change profile picture'}<input type="file" accept="image/*" onChange={chooseAvatar} disabled={avatarBusy||demo}/></label>{demo&&<small className="muted">Sign in to upload a profile picture.</small>}</div><form className="profile-form" onSubmit={updateProfile}><label>Display name<input name="display_name" type="text" placeholder="Your name" defaultValue={session?.user.user_metadata?.full_name||''} maxLength="80" required/></label><button className="primary" disabled={profileBusy||demo}>{profileBusy?'Updating…':'Update profile'}</button>{demo&&<small className="muted">Sign in to update your profile.</small>}</form><div className="setting-line appearance-setting"><span>Appearance</span><div className="appearance-switch" role="group" aria-label="Color appearance"><button type="button" className={theme==='light'?'selected':''} aria-pressed={theme==='light'} onClick={()=>setTheme('light')}>Light</button><button type="button" className={theme==='dark'?'selected':''} aria-pressed={theme==='dark'} onClick={()=>setTheme('dark')}>Dark</button></div></div><div className="setting-line"><span>Interface sounds</span><button className="sound-toggle" type="button" role="switch" aria-label="Interface sounds" aria-checked={soundEnabled} onClick={()=>{setSoundPreference(!soundEnabled);if(!soundEnabled)primeSound();setSoundEnabled(!soundEnabled);try{localStorage.setItem("ift-sound",soundEnabled?"off":"on");}catch{}}}>{soundEnabled?"On":"Off"}</button></div><div className="setting-line"><span>Transaction notification</span><button type="button" className="secondary" disabled={!soundEnabled} onClick={()=>{primeSound().then(()=>playSound('success'));}}>Preview sound</button></div><div className="setting-line"><span>Liquid touch sound</span><button type="button" role="switch" aria-label="Liquid touch sound" aria-checked={tapSound} onClick={()=>setTapSound(v=>!v)}>{tapSound?'On':'Off'}</button></div><div className="setting-line"><span>Success chime</span><button type="button" role="switch" aria-label="Success chime" aria-checked={successSound} onClick={()=>setSuccessSound(v=>!v)}>{successSound?'On':'Off'}</button></div><label>Sound volume: {soundVolume}%<input type="range" min="0" max="100" value={soundVolume} onChange={e=>setSoundVolume(Number(e.target.value))}/></label><p className="muted">A soft chime confirms successful transactions. Device volume and browser audio permissions apply.</p><p className="muted">{demo?'Demo session':session?.user.email}</p><div className="setting-line"><span>Currency</span><b>Bangladeshi taka · BDT</b></div><div className="setting-line"><span>Data storage</span><b>{demo?'Temporary demo session':'Your private cloud account'}</b></div><div className="setting-line"><span>Sync</span><b>{demo?'Disabled in demo':'On refresh and when you return'}</b></div><button className="secondary" onClick={async()=>{if(demo){location.href='/';return;}const {error}=await db.auth.signOut();if(error)setError(error.message);}}>Sign out</button></section><section className="panel settings-panel danger-zone"><h2>Data management</h2><p>Master Reset deletes all transactions and loan or receivable history, then sets account opening balances to zero. Account names, types, icons, and card limits stay. Your login and profile stay intact. New schedules pause, reminders archive and goal allocations reset to zero.</p>{resetOpen?<form className="reset-form" onSubmit={resetFinancialData}><p className="reset-count">This will delete <b>{transactions.length} transactions</b> and reset <b>{accounts.length} account balances</b> to zero. Accounts and card limits will remain.</p><label>Type RESET to confirm<input name="reset_phrase" value={resetPhrase} onChange={e=>setResetPhrase(e.target.value)} autoComplete="off" required/></label>{!demo&&<label>Current account password<input name="reset_password" type="password" value={resetPassword} onChange={e=>setResetPassword(e.target.value)} autoComplete="current-password" required/></label>}<div className="reset-actions"><button type="button" className="secondary" onClick={()=>{setResetOpen(false);setResetPhrase('');setResetPassword('');setError('');}} disabled={resetBusy}>Cancel</button><button type="submit" className="danger-button" disabled={resetBusy||resetPhrase.trim()!=='RESET'||(!demo&&!resetPassword)}>{resetBusy?'Resetting…':'Reset all data'}</button></div></form>:<button type="button" className="danger-button" onClick={()=>{setError('');setResetOpen(true);}}>{demo?'Reset demo data and balances':'Master Reset'}</button>}</section><section className="panel settings-panel"><h2>Developer & support</h2><div className="setting-line"><span>Developer</span><b>Md Mahmudur Rahman</b></div><div className="setting-line"><span>Support</span><a href="mailto:rahman.shuvo95@gmail.com" style={{overflowWrap:"anywhere",textAlign:"right"}}>rahman.shuvo95@gmail.com</a></div></section><section className="panel settings-panel"><h2>Passkey / biometric</h2><p>Secure passkey support needs verified authentication-server and domain configuration. Password sign-in and the existing PIN lock remain available.</p></section><section className="panel settings-panel"><h2>Keep it close</h2><p>On iPhone, open this app in Safari, tap Share, then Add to Home Screen. On Android or desktop, use your browser’s Install app option.</p><p className="muted">An internet connection is needed to load and save your data. Transfer entries move money between accounts without counting as income or expenses.</p></section></>}
   <footer className="main-footer"><div><strong className="footer-brand"><img src={iftLogo} alt=""/>Instant Financial Tracker</strong><span>Designed &amp; developed by Md Mahmudur Rahman</span><a href="mailto:rahman.shuvo95@gmail.com">rahman.shuvo95@gmail.com</a></div><span>IFT &copy; {new Date().getFullYear()}</span></footer>
  </main>
  {(['accounts','activity'].includes(view)||(view==='ledger'&&!isLoanAccount(accounts.find(a=>a.id===selectedAccountId))))&&renderQuickAdd()}
  <nav className="mobile-nav" aria-label="Mobile navigation">{[['home','Home'],['accounts','Accounts'],['activity','Activity']].map(([id,label])=><button key={id} onClick={()=>navigate(id)} className={view===id?'active':''} aria-current={view===id?'page':undefined}><Icon name={id}/><span>{label}</span></button>)}</nav>
  {successReceipt&&!modal&&<TransactionSuccess key={successReceipt.key} receipt={successReceipt.payload} theme={theme} accounts={accounts} onClose={()=>setSuccessReceipt(null)}/>}
  <FinanceToolSheet tool={financialTool} onClose={()=>setFinancialTool(null)} onTool={setFinancialTool} state={financialState} finance={financial} onEntry={openFinancialEntry} onExport={exportCsv} onCommitted={transactionCommitted}/>{avatarFile&&<AvatarCropper file={avatarFile} busy={avatarBusy} error={avatarError} onCancel={()=>{if(!avatarBusy){setAvatarFile(null);setAvatarError('');}}} onSave={saveAvatarCrop}/>}
  {modal&&<dialog ref={dialogRef} className={closing?"dialog closing":"dialog"} onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}} aria-labelledby="dialog-title"><div className="dialog-body"><div className="dialog-heading"><div><p className="eyebrow">KEEP THINGS UP TO DATE</p><h2 id="dialog-title">{modal.kind==='loanTransaction'?({lend:'Lend money',collect:'Record return',borrow:'Borrow money',repay:'Repay money',opening:'Previous balance',allocate:'Assign existing balance'})[modal.item.action]:modal.kind==='chooseTransaction'?'New transaction':modal.kind==='account'?(modal.item?.id?'Edit account':'New account'):(modal.item?.id?'Edit ':'New ')+(modal.item?.type||'expense')}</h2></div><button type="button" className="icon-button" aria-label="Close dialog" onClick={close} disabled={saving}><Icon name="close"/></button></div>{error&&<div className="alert" role="alert">{error}</div>}{modal.kind==='chooseTransaction'?<div className="transaction-choices">{['expense','income','transfer'].map(type=><button type="button" key={type} className={'transaction-choice '+type} disabled={accounts.length<(type==='transfer'?2:1)} onClick={()=>open('transaction',{type,account_id:modal.item?.account_id})}><span className={'transaction-icon '+type}><Icon name={type}/></span><span>{type[0].toUpperCase()+type.slice(1)}</span><span className="choice-chevron">›</span></button>)}{!accounts.length&&<button className="primary" onClick={()=>open('account')}>Add an account</button>}</div>:<form onSubmit={save} key={modal.kind+(modal.item?.id||modal.item?.type||'new')}>
   {modal.kind==='loanTransaction'?<LoanFields item={modal.item} accounts={accounts} transactions={transactions} values={values} AccountPicker={AccountPicker}/>:modal.kind==='account'?<AccountFields item={modal.item} balance={values[modal.item?.id] || 0}/>:<TransactionFields item={modal.item} accounts={accounts} transactions={transactions}/>}
   {duplicateWarning&&<div className="alert duplicate-warning" role="alert"><strong>Review a possible duplicate</strong><p>{duplicateWarning.reason}</p><label className="check-label"><input type="checkbox" name="duplicate_confirmed"/>I reviewed the existing entry and intend to record another transaction.</label></div>}
   {deleteConfirmation&&<div className="inline-confirm" role="group" aria-label="Confirm transaction deletion"><p>Delete this transaction permanently? Account balances and linked loan or savings balances will be recalculated.</p><button type="button" className="delete-transaction-button" disabled={saving||deleting} onClick={deleteCurrentTransaction}>{deleting?'Deleting...':'Confirm delete transaction'}</button><button type="button" className="secondary" disabled={deleting} onClick={()=>setDeleteConfirmation(false)}>Keep transaction</button></div>}
   <div className="dialog-actions">{modal.kind==='transaction'&&modal.item?.id&&!loanMeta(modal.item)&&!modal.item.reversal_of&&<><button type="button" className="text-button" disabled={saving} onClick={()=>{const original=modal.item;setModal(null);setFinancialTool({kind:'refund',original});}}>Refund / reverse</button><button type="button" className="text-button" disabled={saving} onClick={async()=>{if(saveRef.current)return;saveRef.current=true;setSaving(true);try{const t=modal.item;await financial.saveItem('template',{name:t.category||t.type,type:t.type,account_id:t.account_id,transfer_account_id:t.transfer_account_id,amount:t.amount,category:t.category,note:t.note||''});setNotice('Favourite saved. Review it in Favourite Transactions.');}catch(e){setError(e.message);}finally{saveRef.current=false;setSaving(false);}}}>Save as favourite</button></>}{(modal.kind==='transaction'||modal.kind==='loanTransaction')&&canDeleteTransaction(modal.item)&&<button type="button" className="delete-transaction-button" onClick={()=>setDeleteConfirmation(true)} disabled={saving||deleting||deleteConfirmation}>{deleting?'Deleting…':'Delete transaction'}</button>}<button type="button" className="secondary" onClick={close} disabled={saving||deleting}>Cancel</button><button className="primary" disabled={saving||deleting}>{saving?'Saving…':modal.kind==='account'?'Save account':modal.kind==='loanTransaction'?'Save entry':'Save '+modal.item?.type}</button></div>
  </form>}</div></dialog>}
 </div>;
}
function Empty({title,text,button,onClick}){return <div className="empty"><span className="empty-icon"><Icon name="accounts"/></span><h3>{title}</h3><p>{text}</p>{button&&<button className="text-button" onClick={onClick}>{button}</button>}</div>;}
function AccountFields({item,balance}) {
 const [type,setType]=useState(item?.type||'cash');
 const card=cardAmounts(item||{},balance);
 return <>
  <label>Account name<input name="name" placeholder="e.g. Cash, City Bank, bKash" required maxLength="100" defaultValue={item?.name||''} autoFocus/></label>
  <label>Account type<select name="type" value={type} onChange={event=>setType(event.target.value)}>{Object.entries(accountTypes).map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label>
  {type==='credit_card'?<>
   <label>Available limit (BDT)<input name="available_limit" type="number" inputMode="decimal" min="0" step="0.01" placeholder="Current unused card limit" defaultValue={card.available??''} required/></label>
   <label>Outstanding amount (BDT)<input name="outstanding" type="number" inputMode="decimal" min="0" step="0.01" defaultValue={card.outstanding} required/></label>
   <div className="billing-fields-heading"><strong>Billing schedule</strong><span>Optional · helps track your next payment</span></div>
   <label>Last billing / statement date<input name="last_billing_date" type="date" defaultValue={item?.last_billing_date||''}/></label>
   <label>Next billing cycle end date<input name="next_cycle_end_date" type="date" min={item?.last_billing_date||undefined} defaultValue={item?.next_cycle_end_date||''}/></label>
   <label>Payment due date<input name="next_payment_due_date" type="date" min={item?.last_billing_date||undefined} defaultValue={item?.next_payment_due_date||''}/></label>
   <label>Statement amount due (BDT)<input name="statement_due_amount" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" defaultValue={item?.statement_due_amount??'0'}/></label>
   <p className="help-note">Enter the billed amount from your latest statement. It can differ from card outstanding because purchases after the billing date may not be due yet. Update these dates and amount when a new statement arrives.</p>
   <p className="help-note">Enter today's available limit and outstanding. New card spending increases outstanding and reduces available limit. Bill payments update both amounts. Saving these figures reconciles the current card balance.</p>
  </>:<><label>Opening balance (BDT)<input name="opening_balance" type="number" inputMode="decimal" step="0.01" defaultValue={item?.opening_balance??'0'} required/></label><p className="help-note">For loans, start at 0 and add each person's previous balance inside the account. Existing balances are preserved; do not enter them twice. Use a negative opening balance for money you owe. Cash, bank and mobile banking funds appear in Available fund to use. Savings and receivables stay in their own accounts.</p></>}
 </>;
}
function TransactionFields({item,accounts,transactions}){
 const [description,setDescription]=useState(item?.note||''),[category,setCategory]=useState(item?.category||'');
 const type=item?.type||'expense';
 return <>
  <input type="hidden" name="type" value={type}/>
  <label>Amount (BDT)<input autoFocus name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" required defaultValue={item?.amount||''}/></label>
  <div className="field-group"><span>{type==='transfer'?'From account':'Account'}</span><AccountPicker name="account_id" accounts={accounts} defaultValue={item?.account_id||accounts[0]?.id||''} placeholder="Select account" ariaLabel={type==='transfer'?'From account':'Account'}/></div>
  {type==='transfer'?<div className="field-group"><span>To account</span><AccountPicker name="transfer_account_id" accounts={accounts} defaultValue={item?.transfer_account_id||''} placeholder="Select destination" ariaLabel="To account"/></div>:<label>{type==='expense'?'Expense category':'Income source'}<input name="category" maxLength="80" list="categories" value={category} onChange={e=>setCategory(e.target.value)} placeholder={type==='expense'?'e.g. Food & drinks':'e.g. Salary'} required/><datalist id="categories">{(type==='income'?['Salary','Business','Gift','Other']:['Food & drinks','Shopping','Transport','Bills','Health','Family','Education','Other']).map(value=><option key={value} value={value}/>)}</datalist></label>}
  <label>Actual date<input type="date" name="transaction_date" defaultValue={item?.transaction_date||today()} max={today()} required/></label><label>Note <span className="muted">(optional)</span><input name="note" maxLength="500" placeholder="Add a note" defaultValue={item?.note||''} onChange={e=>setDescription(e.target.value)}/></label>{type!=='transfer'&&<CategoryHints text={description} type={type} transactions={transactions} onChoose={setCategory}/>}
 </>;
}
function AccountLedger({card,accounts,account,transactions,balance,accountName,onBack,onEdit,onTransaction,onAdd}) {
 const entries=accountLedger(account,transactions);
 return <section className="ledger-view">
  <div className="toolbar"><button className="secondary" onClick={onBack}>Accounts</button><button className="secondary" onClick={onEdit}>Edit account</button></div>
  <section className="ledger-balance panel"><span className={'account-icon '+account.type}><Icon name={account.type}/></span><div><p>{account.type==='credit_card'?'Outstanding':'Current balance'}</p><h2>{money(account.type==='credit_card'?Math.max(-balance,0):balance)}</h2></div></section>
  {card&&<CardPaymentHistory card={card} accounts={accounts}/>}
  <div className="section-heading"><h2>Ledger</h2><span className="muted">{entries.length} entries</span></div>
  <div className="ledger-table panel"><table><thead><tr><th>Date</th><th>Details</th><th>In</th><th>Out</th><th>Balance</th></tr></thead><tbody>
   <tr><td>—</td><td>Opening balance</td><td>—</td><td>—</td><td>{money(account.opening_balance)}</td></tr>
   {entries.map(row=><tr key={row.id}><td>{new Date(row.transaction_date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</td><td><button className="ledger-entry" onClick={()=>onTransaction(row)}>{row.category||row.type}</button>{row.type==='transfer'&&<small>{accountName(row.account_id)} → {accountName(row.transfer_account_id)}</small>}{loanMeta(row)&&<small>{loanLabel(row)}</small>}{loanNote(row)&&<small>{loanNote(row)}</small>}</td><td className="positive">{row.change>0?money(row.change):'—'}</td><td>{row.change<0?money(-row.change):'—'}</td><td>{money(row.balance)}</td></tr>)}
  </tbody></table></div>
  {account.type==='credit_card'&&<p className="help-note">A negative ledger balance is the amount owed. Card payments appear as money in.</p>}
 </section>;
}
function Auth(props){return <WelcomeAuth db={db} {...props}/>;}

class AppBoundary extends React.Component {
 constructor(props){super(props);this.state={failed:false};}
 static getDerivedStateFromError(){return {failed:true};}
 componentDidMount(){window.dispatchEvent(new Event('ift:ready'));}
 render(){return this.state.failed?<main style={{fontFamily:'system-ui',maxWidth:480,margin:'12vh auto',padding:28,lineHeight:1.6}}><h1>IFT could not open</h1><p>Your saved financial records have not been changed. Reload the app, or repair its loading files.</p><p><a href="/recover.html">Repair loading</a></p><button onClick={()=>location.reload()}>Reload app</button></main>:this.props.children;}
}

createRoot(document.getElementById('root')).render(<AppBoundary><PinGate db={db} demo={demo}><App/></PinGate></AppBoundary>);
