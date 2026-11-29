import {test,expect} from '@playwright/test';
test.use({serviceWorkers:'block'});
test('preview starts with synthetic data and never contacts the real finance backend',async({page},info)=>{
 test.skip(process.env.IFT_PREVIEW_QA!=='1'||info.project.name.startsWith('live'),'Run separately against the default preview build.');
 const calls=[];page.on('request',r=>{if(new URL(r.url()).hostname.endsWith('.supabase.co'))calls.push(r.url());});
 await page.goto('/');await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible();await expect(page.locator('.demo-banner')).toContainText('IFT 2 Preview');await expect(page.locator('.net-card h2')).toContainText('106,900.00');
 await page.getByRole('button',{name:'More tools',exact:true}).click();await page.getByRole('button',{name:'Smart Budget',exact:true}).click();await expect(page.locator('.finance-sheet')).toContainText('Monthly spending');expect(calls).toEqual([]);
});
