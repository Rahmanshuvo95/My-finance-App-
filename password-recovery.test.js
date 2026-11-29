import test from 'node:test';
import assert from 'node:assert/strict';
import {recoveryLocation,passwordValidation,forgetSavedSignIn} from './password-recovery.js';
test('recovery detection accepts email recovery, identifies expired links and never returns tokens',()=>{
 assert.deepEqual(recoveryLocation('https://ift.example/#access_token=secret&refresh_token=secret2&type=recovery'),{recovery:true,error:false});
 assert.deepEqual(recoveryLocation('https://ift.example/#error=access_denied&error_code=otp_expired'),{recovery:false,error:true});
 assert.deepEqual(recoveryLocation('https://ift.example/?type=recovery'),{recovery:false,error:false});
});
test('a new password requires length and confirmation before being sent',()=>{
 assert.ok(passwordValidation('short','short'));assert.ok(passwordValidation('long-enough','different'));assert.equal(passwordValidation('long-enough','long-enough'),'');
});
test('finishing recovery clears only this project sign-in and preserves preferences and other sites',()=>{
 const rows=new Map([['sb-project-auth-token','old session'],['ift-theme','dark'],['unrelated','keep']]);
 forgetSavedSignIn('https://project.supabase.co',{removeItem:key=>rows.delete(key)});
 assert.deepEqual([...rows],[['ift-theme','dark'],['unrelated','keep']]);
});
