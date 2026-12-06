import {test,expect} from '@playwright/test';
test.use({serviceWorkers:'block'});
const nav=page=>page.getByRole('navigation',{name:/^(Mobile|Main) navigation$/});
const sheet=page=>page.locator('.finance-sheet');
async function home(page){await nav(page).getByRole('button',{name:'Home',exact:true}).click();await expect(page.locator('main.main')).toHaveAttribute('data-view','home');}
async function tools(page,kind){await home(page);await page.getByRole('button',{name:'More tools',exact:true}).click();await sheet(page).getByRole('button',{name:kind,exact:true}).click();}
async function close(page){await sheet(page).getByRole('button',{name:'Close financial tool',exact:true}).click();await expect(sheet(page)).toBeHidden();}
async function settled(page){await page.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().iterations)));}
const today=()=>{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');};
test.beforeEach(async({page},info)=>{test.skip(info.project.name.startsWith('live'),'Financial intelligence changes are exercised with synthetic local preview data before production approval.');const errors=[];page.on('pageerror',e=>errors.push(e.message));page.__iftErrors=errors;await page.goto('/?demo=1');await expect(page.locator('.net-card h2')).toContainText('106,900.00');});
test.afterEach(async({page})=>{expect(page.__iftErrors||[]).toEqual([]);});
test('Aurora and Midnight profile menu closes outside on touch and click while inside actions work',async({page})=>{
 const trigger=page.getByRole('button',{name:'Open profile menu',exact:true}),menu=page.locator('.profile-menu'),heading=page.locator('.page-header h1');
 await trigger.click();await expect(menu).toBeVisible();await expect(trigger).toHaveAttribute('aria-expanded','true');
 await menu.locator('.profile-menu-identity').click();await expect(menu).toBeVisible();
 const box=await heading.boundingBox();await page.touchscreen.tap(box.x+3,box.y+box.height/2);
 await expect(menu).toHaveCount(0);await expect(trigger).toHaveAttribute('aria-expanded','false');
 await trigger.click();await expect(menu).toBeVisible();await page.mouse.click(box.x+3,box.y+box.height/2);await expect(menu).toHaveCount(0);
 await trigger.click();await expect(menu).toBeVisible();await page.keyboard.press('Escape');await expect(menu).toHaveCount(0);await expect(trigger).toBeFocused();
 await trigger.click();await menu.getByRole('button',{name:'Use Midnight mode',exact:true}).click();await expect(menu).toHaveCount(0);await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await trigger.click();await expect(menu).toBeVisible();await nav(page).getByRole('button',{name:'Accounts',exact:true}).click();await expect(menu).toHaveCount(0);await expect(page.locator('main.main')).toHaveAttribute('data-view','accounts');
 await trigger.click();await menu.getByRole('button',{name:'App Settings',exact:false}).click();await expect(menu).toHaveCount(0);await expect(page.locator('main.main')).toHaveAttribute('data-view','settings');
});
test('compact reference layout and privacy work across all three pages',async({page},info)=>{
 await expect(page.getByRole('button',{name:/^Safe to Spend/})).toBeVisible();await page.getByRole('button',{name:/^Safe to Spend/}).click();await expect(sheet(page).getByRole('heading',{name:'Safe to Spend',exact:true})).toBeVisible();await expect(sheet(page)).toContainText('Emergency savings already excluded');await close(page);
 await settled(page);await page.screenshot({path:info.outputPath('ift2-home.png'),animations:'disabled'});await page.getByRole('button',{name:'Hide balances',exact:true}).click();await expect(page.locator('.net-card h2')).toHaveText('••••');await page.reload();await expect(page.locator('.net-card h2')).toHaveText('••••');
 await nav(page).getByRole('button',{name:'Accounts',exact:true}).click();await expect(page.getByRole('button',{name:'Open ledger for Savings',exact:true})).toBeVisible();await expect(page.locator('main.main')).toContainText('106,900.00');await settled(page);await settled(page);await page.screenshot({path:info.outputPath('ift2-accounts.png'),animations:'disabled'});
 await nav(page).getByRole('button',{name:'Activity',exact:true}).click();await expect(page.getByRole('heading',{name:'Spending Trend',exact:true})).toBeVisible();await settled(page);await page.screenshot({path:info.outputPath('ift2-activity.png'),animations:'disabled'});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
test('Aurora and Midnight retain chart interaction, privacy and the transaction menu',async({page},info)=>{
 const chart=page.getByRole('region',{name:'Recorded cash flow',exact:true});
 await expect(chart.getByRole('heading',{name:'Cash Flow',exact:true})).toBeVisible();
 const slider=chart.getByRole('slider',{name:'Cash flow day',exact:true});await slider.focus();await slider.press('Home');await expect(chart.locator('.income-value')).toContainText(Number(today().slice(-2))===1?'63,000.00':'51,000.00');await slider.press('End');await expect(chart.locator('.income-value')).toContainText('63,000.00');await expect(chart.locator('.expense-value')).toContainText('27,400.00');
 await page.getByRole('button',{name:'Show income categories',exact:true}).click();await expect(page.getByRole('heading',{name:'Income Sources',exact:true})).toBeVisible();await expect(page.getByRole('group',{name:'Recorded income by category',exact:true})).toContainText('Salary');await page.getByRole('button',{name:'Show expense categories',exact:true}).click();
 await page.getByRole('button',{name:'Hide balances',exact:true}).click();await expect(page.locator('.net-card h2')).toHaveText('••••');await expect(chart.getByRole('slider')).toBeVisible();await page.getByRole('button',{name:'Show balances',exact:true}).click();
 await page.getByRole('button',{name:'Open profile menu',exact:true}).click();await page.getByRole('button',{name:'Use Midnight mode',exact:true}).click();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');await settled(page);await page.screenshot({path:info.outputPath('ift2-home-midnight.png'),animations:'disabled'});
 await page.reload();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');await expect(page.locator('.net-card h2')).toHaveText('••••');await expect(chart.getByRole('slider')).toBeVisible();
 await page.getByRole('button',{name:'Show balances',exact:true}).click();await expect(chart.getByRole('slider')).toBeVisible();
 await page.getByRole('button',{name:'Add a transaction',exact:true}).click();await page.getByRole('menuitem',{name:'Expense',exact:true}).click();const dialog=page.getByRole('dialog',{name:'New expense',exact:true});await expect(dialog).toBeVisible();await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await expect(dialog).toBeHidden();
 await page.getByRole('button',{name:'Paste SMS',exact:true}).click();await expect(sheet(page).getByRole('heading',{name:'SMS Entry',exact:true})).toBeVisible();await close(page);
 await page.getByRole('button',{name:'Open profile menu',exact:true}).click();await page.getByRole('button',{name:'Use Aurora mode',exact:true}).click();await expect(page.locator('html')).toHaveAttribute('data-theme','light');await settled(page);await page.screenshot({path:info.outputPath('ift2-home-aurora.png'),animations:'disabled'});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
test('budget CRUD changes planning without moving cash',async({page})=>{
 await page.getByRole('button',{name:'Budgets',exact:true}).click();await sheet(page).getByRole('button',{name:'Add Budget',exact:true}).click();let d=sheet(page);await d.getByLabel('Name',{exact:true}).fill('Education monthly');await d.getByLabel('Amount (BDT)',{exact:true}).fill('1000');await d.getByLabel('Category',{exact:true}).fill('Education');await d.getByRole('button',{name:'Save Budget',exact:true}).click();
 let row=d.locator('.managed-item').filter({hasText:'Education monthly'});await expect(row).toContainText('1,000.00');await row.getByRole('button',{name:'Edit',exact:true}).click();await d.getByLabel('Amount (BDT)',{exact:true}).fill('1200');await d.getByRole('button',{name:'Save Budget',exact:true}).click();row=d.locator('.managed-item').filter({hasText:'Education monthly'});await expect(row).toContainText('1,200.00');await row.getByRole('button',{name:'Remove',exact:true}).click();await row.getByRole('button',{name:'Remove plan',exact:true}).click();await expect(row).toHaveCount(0);await close(page);await expect(page.locator('.net-card h2')).toContainText('106,900.00');
});
test('savings contribution and transaction deletion reconcile allocations and balances',async({page})=>{
 await page.getByRole('button',{name:'Goals',exact:true}).click();await sheet(page).getByRole('button',{name:'Record a contribution',exact:true}).click();let d=page.getByRole('dialog',{name:'New transfer',exact:true});await d.getByLabel('Amount (BDT)',{exact:true}).fill('1000');await d.getByRole('button',{name:'Save transfer',exact:true}).click();await expect(d).toBeHidden();await expect(page.locator('.net-card h2')).toContainText('105,900.00');
 await page.getByRole('button',{name:'Goals',exact:true}).click();await expect(sheet(page)).toContainText('6,000.00');await close(page);await nav(page).getByRole('button',{name:'Activity',exact:true}).click();await page.locator('.transaction-row').first().click();d=page.getByRole('dialog',{name:'Edit transfer',exact:true});await d.getByRole('button',{name:'Delete transaction',exact:true}).click();await expect(d.getByRole('group',{name:'Confirm transaction deletion',exact:true})).toBeVisible();await expect(page.locator('.transaction-row').first()).toContainText('1,000.00');await d.getByRole('button',{name:'Keep transaction',exact:true}).click();await expect(d.getByRole('group',{name:'Confirm transaction deletion',exact:true})).toHaveCount(0);await d.getByRole('button',{name:'Delete transaction',exact:true}).click();await d.getByRole('button',{name:'Confirm delete transaction',exact:true}).click();await expect(d).toBeHidden();await home(page);await expect(page.locator('.net-card h2')).toContainText('106,900.00');await page.getByRole('button',{name:'Goals',exact:true}).click();await expect(sheet(page)).toContainText('5,000.00');
});
test('SMS stays local, duplicate review is explicit and favourites require confirmation',async({page})=>{
 await tools(page,'Paste SMS');let d=sheet(page);await d.getByLabel('Paste SMS',{exact:true}).fill('City Bank A/C 1234567890 debited BDT 125.00 on '+today()+'. Ref ABC123456. Balance BDT 2000');await d.getByRole('button',{name:'Parse message',exact:true}).click();await expect(d.locator('.sms-review')).toContainText('•••• 7890');await d.getByLabel('Financial classification',{exact:true}).selectOption('expense');await d.getByLabel('Account',{exact:true}).selectOption('demo-cash');await d.getByLabel('Category / source',{exact:true}).fill('Food & drinks');await d.getByLabel('Description',{exact:true}).fill('Lunch');await d.getByLabel('I reviewed the amount, accounts, date and classification.',{exact:true}).check();await d.getByRole('button',{name:'Continue to transaction confirmation',exact:true}).click();
 d=page.getByRole('dialog',{name:'New expense',exact:true});await d.getByRole('button',{name:'Save expense',exact:true}).click();await expect(d).toBeHidden();await expect(page.locator('.net-card h2')).toContainText('106,775.00');
 await page.getByRole('button',{name:'Add a transaction',exact:true}).click();await page.getByRole('menuitem',{name:'Expense',exact:true}).click();d=page.getByRole('dialog',{name:'New expense',exact:true});await d.getByLabel('Amount (BDT)',{exact:true}).fill('125');await d.getByLabel('Expense category',{exact:true}).fill('Food & drinks');await d.getByLabel(/Note/).fill('Lunch');await d.getByRole('button',{name:'Save expense',exact:true}).click();await expect(d).toContainText('Review a possible duplicate');await expect(page.locator('.net-card h2')).toContainText('106,775.00');await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Save expense',exact:true}).click();await expect(d).toBeHidden();await expect(page.locator('.net-card h2')).toContainText('106,650.00');
 await nav(page).getByRole('button',{name:'Activity',exact:true}).click();await page.locator('.transaction-row').first().click();d=page.getByRole('dialog',{name:'Edit expense',exact:true});await d.getByRole('button',{name:'Save as favourite',exact:true}).click();await expect(page.getByRole('status')).toContainText('Favourite saved');await d.getByRole('button',{name:'Cancel',exact:true}).click();await expect(d).toBeHidden();await tools(page,'Favourites');await expect(sheet(page)).toContainText('Food & drinks');await sheet(page).getByRole('button',{name:'Review and use favourite',exact:true}).last().click();await expect(page.getByRole('dialog',{name:'New expense',exact:true})).toBeVisible();await expect(page.locator('.net-card h2')).toContainText('106,650.00');
});
test('recurring occurrences require confirmation and cannot post twice',async({page})=>{
 await tools(page,'Recurring Entries');let d=sheet(page);await d.getByRole('button',{name:'Add Recurring entry',exact:true}).click();await d.getByLabel('Name',{exact:true}).fill('Daily QA');await d.getByLabel('Amount (BDT)',{exact:true}).fill('50');await d.getByLabel('Account',{exact:true}).selectOption('demo-cash');await d.getByLabel('Category',{exact:true}).fill('Bills');await d.getByLabel('Frequency',{exact:true}).selectOption('daily');await d.getByRole('button',{name:'Save Recurring entry',exact:true}).click();await close(page);await expect(page.locator('.net-card h2')).toContainText('106,900.00');await page.getByRole('button',{name:'Financial calendar',exact:true}).click();d=sheet(page);let row=d.locator('.calendar-event').filter({hasText:'Daily QA'}).first();await row.getByRole('button',{name:'Review / record',exact:true}).click();await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Record occurrence',exact:true}).click();row=d.locator('.calendar-event').filter({hasText:'Daily QA'}).first();await expect(row).toContainText('completed');await expect(row.getByRole('button',{name:'Review / record',exact:true})).toHaveCount(0);await close(page);await expect(page.locator('.net-card h2')).toContainText('106,850.00');
});
test('refunds reduce expenses and simulation never creates an entry',async({page})=>{
 await page.getByRole('button',{name:'Add a transaction',exact:true}).click();await page.getByRole('menuitem',{name:'Expense',exact:true}).click();let d=page.getByRole('dialog',{name:'New expense',exact:true});await d.getByLabel('Amount (BDT)',{exact:true}).fill('100');await d.getByLabel('Expense category',{exact:true}).fill('Refund QA');await d.getByRole('button',{name:'Save expense',exact:true}).click();await expect(d).toBeHidden();await nav(page).getByRole('button',{name:'Activity',exact:true}).click();await page.locator('.transaction-row').first().click();await page.getByRole('button',{name:'Refund / reverse',exact:true}).click();d=sheet(page);await d.getByLabel('Returned amount (BDT)',{exact:true}).fill('20');await d.getByRole('button',{name:'Record refund / reversal',exact:true}).click();await expect(d).toBeHidden();await home(page);await expect(page.locator('.summary-grid')).toContainText('63,000.00');await expect(page.locator('.summary-grid')).toContainText('27,480.00');await expect(page.locator('.net-card h2')).toContainText('106,820.00');await tools(page,'Purchase Simulator');d=sheet(page);await d.getByLabel('Purchase amount (BDT)',{exact:true}).fill('10000');await d.getByRole('button',{name:'Run simulation',exact:true}).click();await expect(d).toContainText('Simulation only');await close(page);await expect(page.locator('.net-card h2')).toContainText('106,820.00');
});
test('main balance alone conceals while card payment receipt and forecast stay visible',async({page})=>{
 const total=page.locator('.net-card h2');
 await page.getByRole('button',{name:'Hide balances',exact:true}).click();
 await expect(total).toHaveText('••••');
 await expect(page.locator('.summary-grid')).toContainText('63,000.00');
 await page.getByRole('button',{name:'Show balances',exact:true}).click();
 await expect(total).toContainText('106,900.00');
 await expect(total).toHaveText('••••',{timeout:9000});
 await nav(page).getByRole('button',{name:'Accounts',exact:true}).click();
 await page.getByRole('button',{name:'Open ledger for SEBL Credit Card',exact:true}).click();
 await expect(page.getByRole('region',{name:'Card payments for SEBL Credit Card'})).toContainText('No');
 await page.getByRole('button',{name:'Add a transaction',exact:true}).click();
 await page.getByRole('menuitem',{name:'Transfer',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'New transfer',exact:true});
 await dialog.getByRole('spinbutton',{name:'Amount (BDT)',exact:true}).fill('1000');
 await dialog.getByRole('button',{name:'From account',exact:true}).click();
 await dialog.getByRole('option',{name:'City Bank',exact:true}).click();
 await dialog.getByRole('button',{name:'To account',exact:true}).click();
 await dialog.getByRole('option',{name:'SEBL Credit Card',exact:true}).click();
 await dialog.getByRole('button',{name:'Save transfer',exact:true}).click();
 const receipt=page.getByRole('dialog',{name:'Card Payment Recorded',exact:true});
 await expect(receipt).toContainText('Previous outstanding');
 await expect(receipt).toContainText('Updated outstanding');
 await expect(receipt).toContainText('not bank-confirmed');
 await receipt.getByRole('button',{name:'Done',exact:true}).click();
 await expect(page.getByRole('region',{name:'Card payments for SEBL Credit Card'})).toContainText('1,000.00');
 await home(page);await expect(total).toHaveText('••••');
 await expect(page.locator('.summary-grid')).toContainText('63,000.00');
 await page.getByRole('button',{name:/Credit Card Payments & Payoff/}).click();
 await expect(sheet(page).getByRole('region',{name:'Credit card payoff forecast'})).toContainText('Insufficient payment history');
 await close(page);
 await page.getByRole('button',{name:'Open profile menu',exact:true}).click();
 await page.getByRole('button',{name:/App Settings/}).click();
 await page.getByRole('checkbox',{name:'Hide main balance',exact:true}).uncheck();
 await home(page);await expect(total).toContainText('105,900.00');
});
