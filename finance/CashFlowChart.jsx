import React,{useId,useMemo,useState} from 'react';
import {money} from '../ledger.js';
import {balancesHidden} from '../privacy.js';
import {recordedCashFlow} from './cash-flow.js';

const axis=n=>{const value=n/100;return Math.abs(value)>=1000?(value/1000).toLocaleString('en-GB',{maximumFractionDigits:1})+'k':value.toLocaleString('en-GB',{maximumFractionDigits:0});};
export function CashFlowChart({transactions,month,today,quickAdd}){
 const id=useId().replaceAll(':',''),flow=useMemo(()=>recordedCashFlow(transactions,month,today),[transactions,month,today]);
 const [selection,setSelection]=useState(null),index=selection?.month===month?Math.min(selection.index,flow.points.length-1):flow.points.length-1;
 const point=flow.points[index],hidden=balancesHidden(),pick=i=>setSelection({month,index:Math.max(0,Math.min(flow.points.length-1,i))});
 const max=Math.max(1,...flow.points.flatMap(p=>[p.income,p.expense])),min=Math.min(0,...flow.points.flatMap(p=>[p.income,p.expense]));
 const span=max-min||1,x=i=>34+i*288/Math.max(1,flow.points.length-1),y=value=>112-(value-min)/span*88;
 const line=key=>flow.points.map((p,i)=>(i?'L':'M')+x(i).toFixed(2)+','+y(p[key]).toFixed(2)).join(' ');
 const labels=[0,Math.floor((flow.points.length-1)/2),flow.points.length-1].filter((n,i,a)=>n>=0&&a.indexOf(n)===i);
 function pointer(e){const box=e.currentTarget.getBoundingClientRect(),position=((e.clientX-box.left)/box.width*340-34)/288;pick(Math.round(position*(flow.points.length-1)));}
 return <section className="panel home-cash-flow" aria-label="Recorded cash flow"><div className="cash-flow-heading"><div><h2>Cash Flow</h2><span>Recorded income &amp; expense</span></div>{quickAdd}</div>
 {hidden?<div className="cash-flow-private">Financial chart hidden</div>:!flow.hasActivity?<div className="cash-flow-empty">Your recorded income and expenses will appear here. Transfers and planned entries are excluded.</div>:<>
 <div className="cash-flow-legend"><span><i className="income-dot"/>Income</span><span><i className="expense-dot"/>Expense</span><small>Cumulative · BDT</small></div>
 <svg className="cash-flow-svg" viewBox="0 0 340 138" role="img" aria-label={'Recorded income and expense for '+month} onPointerDown={pointer} onPointerMove={e=>{if(e.pointerType==='mouse')pointer(e);}}>
 <defs><linearGradient id={'cash-income-'+id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--cash-income)" stopOpacity=".18"/><stop offset="1" stopColor="var(--cash-income)" stopOpacity="0"/></linearGradient><linearGradient id={'cash-expense-'+id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--cash-expense)" stopOpacity=".19"/><stop offset="1" stopColor="var(--cash-expense)" stopOpacity="0"/></linearGradient></defs>
 {[0,.5,1].map(part=>{const value=min+(max-min)*part;return <g key={part}><path d={'M34 '+y(value)+'H322'} stroke="var(--line)"/><text x="28" y={y(value)+3} textAnchor="end">{axis(value)}</text></g>;})}
 {['income','expense'].map(key=><g key={key} data-series={key}><path d={line(key)+' L'+x(flow.points.length-1)+','+y(0)+' L34,'+y(0)+' Z'} fill={'url(#cash-'+key+'-'+id+')'}/><path d={line(key)} fill="none" stroke={'var(--cash-'+key+')'} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>{labels.map(i=><circle key={i} cx={x(i)} cy={y(flow.points[i][key])} r="2.6" fill={'var(--cash-'+key+')'} stroke="var(--ift2-surface)" strokeWidth="1.3"/>)}</g>)}
 {point&&<g className="cash-flow-selection"><path d={'M'+x(index)+' 19V115'} stroke="var(--muted)" strokeDasharray="2 4" opacity=".4"/>{['income','expense'].map(key=><circle key={key} cx={x(index)} cy={y(point[key])} r="3.4" fill={'var(--cash-'+key+')'} stroke="var(--ift2-surface)" strokeWidth="1.5"/>)}</g>}
 {labels.map(i=><text key={i} x={x(i)} y="131" textAnchor="middle">{flow.points[i].day} {new Date(flow.points[i].date+'T12:00:00').toLocaleDateString('en-GB',{month:'short'})}</text>)}
 </svg>
 <div className="cash-flow-readout" aria-live="polite"><span>{point?.day} {new Date((point?.date||month+'-01')+'T12:00:00').toLocaleDateString('en-GB',{month:'short'})}</span><b className="income-value"><span className="sr-only">Income: </span>{money((point?.income||0)/100)}</b><b className="expense-value"><span className="sr-only">Expense: </span>{money((point?.expense||0)/100)}</b></div>
 <input className="cash-flow-slider" type="range" min="1" max={Math.max(1,flow.points.length)} value={index+1} aria-label="Cash flow day" aria-valuetext={point?.date} onChange={e=>pick(Number(e.target.value)-1)}/>
 </>}
 </section>;
}
