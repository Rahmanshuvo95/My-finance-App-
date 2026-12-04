import React,{useMemo,useState} from 'react';
import {availableFundLedger} from './fund-ledger.js';
import {money} from './ledger.js';
import {loanLabel,loanNote,loanMeta} from './loan-meta.js';
export default function FundLedger({accounts,transactions,onBack,onTransaction}){
 const [from,setFrom]=useState(''),[to,setTo]=useState(''),[account,setAccount]=useState(''),[type,setType]=useState('');
 const ledger=useMemo(()=>availableFundLedger(accounts,transactions,{from,to}),[accounts,transactions,from,to]);
 const name=id=>accounts.find(a=>a.id===id)?.name||'Account';
 const visible=ledger.rows.filter(t=>(!account||t.account_id===account||t.transfer_account_id===account)&&(!type||t.type===type));
 return <section className="panel fund-ledger"><div className="toolbar"><button type="button" className="secondary" onClick={onBack}>‹ Home</button><h2>Fund Ledger</h2></div><p className="muted">Cash, bank and mobile banking combined. Internal transfers do not change the total.</p>
 <div className="fund-ledger-totals">{[['Opening balance',ledger.opening],['Fund inflow',ledger.inflow],['Fund outflow',ledger.outflow],['Closing balance',ledger.closing]].map(([label,value])=><div key={label}><small>{label}</small><strong>{money(value)}</strong></div>)}</div>
 <p className="muted">Current available funds: {money(ledger.dashboard)}</p>
 <div className="fund-ledger-filters"><label>From<input type="date" value={from} max={to||undefined} onChange={e=>setFrom(e.target.value)}/></label><label>To<input type="date" value={to} min={from||undefined} onChange={e=>setTo(e.target.value)}/></label><label>Account<select value={account} onChange={e=>setAccount(e.target.value)}><option value="">All accounts</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Type<select value={type} onChange={e=>setType(e.target.value)}><option value="">All types</option><option value="income">Income</option><option value="expense">Expense</option><option value="transfer">Transfer</option></select></label></div>
 <p className="muted">Running balances include every fund movement, even when account or type filters hide a row.</p>
 {visible.map(t=><button key={t.id} type="button" className="transaction-row fund-ledger-row" onClick={()=>onTransaction(t)}><span className="row-label"><strong>{loanLabel(t)}</strong><small>{t.transaction_date} · {name(t.account_id)}{t.transfer_account_id?' → '+name(t.transfer_account_id):''}</small><small>{loanMeta(t)?loanNote(t):t.note}</small></span><span><strong className={t.change>0?'positive':t.change<0?'negative':''}>{t.change>0?'+':''}{money(t.change)}</strong><small>Balance {money(t.balance)}</small></span></button>)}
 {!visible.length&&<p className="muted">No fund movements in this view.</p>}</section>;
}
