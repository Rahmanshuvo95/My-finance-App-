import {test} from 'node:test';
import assert from 'node:assert/strict';
import {money} from './ledger.js';
import {BALANCE_REVEAL_MS,balancePrivacyEnabled,balancesHidden,balancesRevealing,concealRevealedBalances,setBalancesHidden,toggleBalances} from './privacy.js';

test('temporary reveal never changes the stored preference and expires after five seconds', t=>{
 t.mock.timers.enable({apis:['setTimeout','Date'],now:10000});
 const original=globalThis.localStorage;
 const storage=new Map();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem:(key,value)=>storage.set(key,value)}});
 try{
  setBalancesHidden(false);
  toggleBalances();
  assert.equal(balancesHidden(),true);
  assert.equal(storage.get('ift-balance-hidden'),'yes');
  toggleBalances();
  assert.equal(balancePrivacyEnabled(),true);
  assert.equal(balancesRevealing(),true);
  assert.match(money(1234),/1,234/);
  assert.equal(storage.get('ift-balance-hidden'),'yes');
  t.mock.timers.tick(BALANCE_REVEAL_MS-1);
  assert.equal(balancesHidden(),false);
  t.mock.timers.tick(1);
  assert.equal(balancesHidden(),true);
  toggleBalances();
  concealRevealedBalances();
  assert.equal(balancesHidden(),true);
  toggleBalances();
  toggleBalances();
  assert.equal(balancesHidden(),true);
  setBalancesHidden(false,{persist:false});
  assert.equal(storage.get('ift-balance-hidden'),'yes');
 }finally{
  setBalancesHidden(false,{persist:false});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:original});
 }
});
