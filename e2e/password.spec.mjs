import {test,expect} from '@playwright/test';
test.use({serviceWorkers:'block'});
// Deliberately synthetic placeholder, never an identifier from a real account.
const USER='00000000-0000-4000-8000-000000000001';
function recoveryHash(){const now=Math.floor(Date.now()/1000),token=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:USER,aud:'authenticated',role:'authenticated',iat:now,exp:now+3600})).toString('base64url')+'.qa-signature';return '#'+new URLSearchParams({access_token:token,refresh_token:'qa-recovery-refresh',expires_in:'3600',token_type:'bearer',type:'recovery'});}
async function backend(page,{invalid=false}={}){
 const calls={recovery:[],updates:[],privateReads:0,logouts:0};
 const user={id:USER,aud:'authenticated',role:'authenticated',email:'reset-qa@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()};
 await page.context().route(url=>url.hostname.endsWith('.supabase.co'),async route=>{
  const req=route.request(),url=new URL(req.url());const send=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  if(url.pathname==='/auth/v1/recover'){calls.recovery.push({data:req.postDataJSON(),redirect:url.searchParams.get('redirect_to')});return send({});}
  if(url.pathname==='/auth/v1/user'){if(invalid)return send({message:'Token expired',code:'bad_jwt'},401);if(req.method()==='PUT')calls.updates.push(req.postDataJSON());return send(user);}
  if(url.pathname==='/auth/v1/logout'){calls.logouts++;return route.fulfill({status:204,body:''});}
  if(url.pathname.startsWith('/rest/v1/')){calls.privateReads++;return send({message:'PIN required'},403);}
  return send({});
 });return calls;
}
test.beforeEach(async({},info)=>{test.skip(info.project.name.startsWith('live'),'Recovery tests use synthetic Auth responses and never email real users or change real passwords.');});
test('forgot password is reachable from login and requests an email without disclosing account existence',async({page})=>{
 const calls=await backend(page);await page.goto('/');await page.getByRole('link',{name:'Forgot password?',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Reset your password',exact:true})).toBeVisible();
 await page.getByLabel('Email',{exact:true}).fill('reset-qa@example.invalid');await page.getByRole('button',{name:'Send reset link',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('If an account exists');expect(calls.recovery).toHaveLength(1);expect(calls.recovery[0].data.email).toBe('reset-qa@example.invalid');expect(new URL(calls.recovery[0].redirect).pathname).toBe('/password.html');expect(calls.privateReads).toBe(0);
});
test('Aurora and Midnight password recovery handles root callbacks without a PIN or financial reads',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));const calls=await backend(page);
 await page.addInitScript(()=>{localStorage.setItem('sb-jurbhyaushwjtbmfaptj-auth-token','old-session-sentinel');localStorage.setItem('ift-theme','dark');localStorage.setItem('unrelated-reset-sentinel','keep');});
 await page.goto('/'+recoveryHash());await expect(page).toHaveURL(/\/password\.html$/);
 await expect(page.getByRole('heading',{name:'Choose a new password',exact:true})).toBeVisible();expect(calls.privateReads).toBe(0);
 await page.getByLabel('New password',{exact:true}).fill('New-qa-password-42');await page.getByLabel('Confirm new password',{exact:true}).fill('Wrong-qa-password-42');
 await page.getByRole('button',{name:'Save new password',exact:true}).click();await expect(page.getByRole('alert')).toContainText('do not match');expect(calls.updates).toHaveLength(0);
 await page.getByLabel('Confirm new password',{exact:true}).fill('New-qa-password-42');
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');await expect(page.locator('.entry-content')).toHaveCSS('opacity','1');await page.screenshot({path:info.outputPath('password-recovery-midnight.png'),animations:'disabled'});
 await page.getByRole('button',{name:'Use Aurora mode',exact:true}).click();await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.getByRole('button',{name:'Save new password',exact:true}).click();await expect(page.getByRole('heading',{name:'Password updated',exact:true})).toBeVisible();
 expect(calls.updates).toHaveLength(1);expect(calls.updates[0]).toMatchObject({password:'New-qa-password-42'});expect(calls.logouts).toBe(1);expect(calls.privateReads).toBe(0);
 const stored=await page.evaluate(()=>({auth:localStorage.getItem('sb-jurbhyaushwjtbmfaptj-auth-token'),other:localStorage.getItem('unrelated-reset-sentinel'),values:[...Object.values(localStorage),...Object.values(sessionStorage)]}));
 expect(stored.auth).toBeNull();expect(stored.other).toBe('keep');expect(stored.values.some(v=>v.includes('New-qa-password-42')||v.includes('qa-recovery-refresh'))).toBe(false);expect(errors).toEqual([]);
});
test('expired or invalid recovery links show a new-link form without opening financial data',async({page})=>{
 const calls=await backend(page,{invalid:true});await page.goto('/password.html'+recoveryHash());
 await expect(page.getByRole('heading',{name:'Reset your password',exact:true})).toBeVisible();await expect(page.getByRole('alert')).toContainText('expired or is invalid');expect(calls.privateReads).toBe(0);expect(calls.updates).toHaveLength(0);
 await page.goto('/#error=access_denied&error_code=otp_expired');await expect(page).toHaveURL(/\/password\.html$/);await expect(page.getByRole('alert')).toContainText('expired or is invalid');expect(calls.privateReads).toBe(0);
});
