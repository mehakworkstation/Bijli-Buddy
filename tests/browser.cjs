// Each test opens a new browser context with empty cookies and storage.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const srv=require('../server').create(':memory:');
async function check(browser,url,width,backend){
 const p=await browser.newPage({viewport:{width,height:840},reducedMotion:backend?'no-preference':'reduce',timezoneId:'America/New_York'});
 p.setDefaultTimeout(process.env.BIJLI_TEST_URL?45000:12000);const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log('Page error',e.message.slice(0,150))});
 await p.goto(url);
 const loc=x=>p.frameLocator('#review').locator(x);
 const ready=async()=>loc('body:not([aria-busy]) #labNav:not([hidden])').waitFor();
 const click=async x=>{await loc(x).first().click();await ready()};
 const act=x=>click('[data-act="'+x+'"]'),nav=x=>click('#labNav [data-act="'+x+'"]');
 const field=x=>loc('#editor [name="'+x+'"]');
 const fill=async obj=>{for(const [k,v] of Object.entries(obj))await field(k).fill(String(v))};
 const save=async()=>{await click('#save');await loc('#modal').waitFor({state:'hidden'})};
 const contains=async (txt,x='#main')=>{const val=await loc(x).innerText();assert.ok(val.includes(txt),'Expected '+txt+' in '+val.slice(0,250))};
 const snap=async x=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+width+'-'+x+'.png',timeout:30000})};
 const fit=async()=>assert.equal(await loc('body').evaluate(b=>b.scrollWidth<=innerWidth+1),true,'Content too wide');
 console.log('Checking',width,backend?'server':'offline');
 assert.equal(await p.evaluate(()=>Bridge.web),backend);
 const launch=async kind=>{await p.locator('[data-launch="'+kind+'"]').first().click();await ready();assert.equal(await p.locator('#landing').isVisible(),false)};
 const back=async()=>{await loc('.wordmark').click();await p.locator('#landing').waitFor()};
 assert.equal(await p.locator('#landing main>section').count(),8);
 await p.waitForTimeout(1550);await snap('landing');
 await p.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await p.locator('.homePreview .city').count(),1);
 assert.deepEqual(await p.locator('.step h3').allTextContents(),['Home','Bill','Power cuts','History']);
 await p.evaluate(()=>scrollTo({top:475,behavior:'instant'}));await snap('cards');await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
 if(width<500){await p.click('#menu');await p.locator('#nav.show').waitFor();await p.click('#menu')}
 await launch('open');await fit();await contains('What runs');await snap('home');
 await act('planner');await fill({budget:6500});await contains('No usage yet','#planPreview');await act('cancel');
 await act('theme');await back();assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');await p.locator('#theme').click();
 await p.locator('#flowAfter').click();assert.match(await p.locator('#flowResult').textContent(),/6,382.00/);
 await p.locator('#flowToggle').click();assert.match(await p.locator('#flowNotes').innerText(),/28.91/);
 await p.locator('#flowBefore').click();
 await launch('usage');await contains('Air conditioner','.devices');await back();
 await launch('bill');await contains('8,511.60');await back();
 await launch('power');await contains('Feeder directory');await back();
 await p.locator('[data-launch=open]').last().click();await ready();await contains('What runs');await back();
 console.log('Landing page, calculator, theme, return and dashboard shortcuts passed');
 await launch('single');await contains('8,511.60');await contains('MALIR CITY');await fit();await snap('sample');
 await act('planner');await fill({budget:6500});await field('limit').selectOption('200');
 await contains('60 min less per day','#planPreview');await contains('2,129.60','#planPreview');
 await contains('971.10','#planPreview');await contains('6.66 kWh/day','#planPreview');await fit();
 await snap('planner');
 await loc('[data-act=applyPlan]').scrollIntoViewIfNeeded();
 await snap('suggestions');
 await loc('#devicePrefs summary').click();assert.ok(await field('flex1').isDisabled());
 await field('flex4').uncheck();assert.equal(await loc('.planStep').filter({hasText:'Air conditioner'}).count(),0);
 await field('flex4').check();await loc('#devicePrefs summary').click();
 await act('applyPlan');await loc('#modal').waitFor({state:'hidden'});await contains('6,382.00');await contains('0.5 units to limit');
 await act('planner');await contains('within your target','#planPreview');await act('undoPlan');await contains('8,511.60');
 await nav('bill');await act('planner');await fill({budget:100});await contains('too low','#planPreview');
 await fill({budget:-1});assert.ok(await loc('#save').isDisabled());await act('cancel');await nav('overview');
 await loc('#what').selectOption('4');
 await loc('#hours').fill('1.5');assert.equal(await loc('#hrInput').inputValue(),'1.5');await loc('#hrInput').fill('2');await contains('2,129.60 less','#preview');await act('apply');await contains('199.5 kWh');
 await nav('bill');await contains('6,382.00');await fit();await snap('bill');
 await nav('history');await act('reset');await save();await contains('8,511.60');
 await act('switch');await contains('What runs');await contains(backend?'server':'this browser','#storage');
 await act('theme');assert.equal(await loc('html').getAttribute('data-theme'),'dark');await snap('dark');await act('theme');
 console.log('Example and tariff transition passed');
 await act('preset');assert.equal(await loc('#preset').inputValue(),'Ceiling fan');await fill({qty:3});await contains('67.5 kWh','#subtotal');
 await save();await contains('67.5 kWh');
 await nav('overview');await act('edit');await fill({name:'Living <room>',hours:8});await save();await contains('Living <room>');await contains('54 kWh');
 await act('cycle');await fill({days:25});await save();await contains('45 kWh');
 await act('add');await loc('#preset').selectOption('Iron');await save();await contains('57.5 kWh');
 await act('delete');await act('cancel');await contains('57.5 kWh');await loc('[data-act=delete][data-i="1"]').click();await save();await contains('45 kWh');
 await nav('overview');await fit();await act('read');await fill({start:1200,end:1199,elapsed:10});
 await loc('#save').click();await contains('at least','#issue');await fill({end:1260});await save();await contains('150 kWh');await act('meter');
 await act('cycle');await fill({days:5});await loc('#save').click();await contains('elapsed','#issue');await act('cancel');
 await nav('bill');await contains('150 billed');await act('useDevices');await contains('45 billed');await act('useMeter');
 await act('rates');await field('category').selectOption('tou');await fill({peak:25,mdi:4,kw:6});await save();await contains('Off-peak');
 await act('planner');await fill({budget:9000});assert.ok(await field('limit').isDisabled());await contains('There are no unit slabs','#planPreview');await act('cancel');
 await act('rates');await field('category').selectOption('protected');await fill({kw:2,variable:1,tax:10,extras:-10});await save();
 await contains('2,689.95');await act('archive');await save();await contains('2,689.95');await fit();
 console.log('Appliance editor, readings, adjustments, and archive passed');
 const download=async a=>{const [d]=await Promise.all([p.waitForEvent('download'),act(a)]);return fs.readFileSync(await d.path())};
 assert.match((await download('csv')).toString(),/2689.95/);
 await nav('power');await fit();await loc('#search').fill('yyyyyyy');await contains('No match');await loc('#grid').selectOption('AIRPORT 2');
 await loc('#search').fill('Malir City');await act('choose');await contains('12:35','#clock');await contains('6 h','#clock');await snap('schedule');
 await act('outage');await contains('Ongoing');await nav('overview');await contains('Outage logged');await act('outage');await nav('power');await contains('Power went out');
 await nav('history');const buf=await download('backup');assert.equal(JSON.parse(buf).outages.length,1);
 await act('dropMonth');await save();await contains('No months');
 await nav('power');await act('dropLog');await save();await act('forget');await contains('No outages');await contains('Select your feeder','#clock');
 await nav('overview');await act('meter');await act('clearMeter');await save();await contains('No photo');
 await nav('history');await act('reset');await save();await contains('What runs');
 await nav('history');await act('restore');
 const backup=buffer=>loc('#restore').setInputFiles({name:'saved.json',mimeType:'application/json',buffer});
 await backup(Buffer.from('{}'));await loc('#save').click();await loc('#issue').getByText(/not a valid/).waitFor();
 await backup(buf);await save();await contains('2,689.95');await contains('MALIR CITY');
 await act('sources');await contains('Residential A-1','#fields');await act('cancel');
 await act('planner');await fill({budget:3000});await field('limit').selectOption('100');
 await contains('Meter projection','#planPreview');await contains('60 units recorded','#planPreview');
 await contains('2.66 kWh/day','#planPreview');assert.equal(await loc('[data-act=applyPlan]').count(),0);
 await save();await contains('2,689.95');console.log('Budget preview, protection, device locks, apply, undo and meter guidance passed');
 await back();await launch('single');await contains('8,511.60');await back();
 await p.reload();await launch('open');
 await act('planner');assert.equal(await field('budget').inputValue(),'3000');assert.equal(await field('limit').inputValue(),'100');
 await field('budget').fill('');await field('limit').selectOption('');await save();await act('planner');assert.equal(await field('budget').inputValue(),'');await act('cancel');
 await contains('2,689.95');await contains('MALIR CITY');await nav('history');await contains('Protected');
 await act('switch');await contains('8,511.60');
 await act('read');await fill({start:1000,end:1170,elapsed:24});await save();
 await act('planner');await fill({budget:6500});await field('limit').selectOption('200');await contains('105 min less per day','#planPreview');
 await contains('5 kWh/day','#planPreview');await snap('meter-plan');await save();
 await contains('212.5 kWh');await contains('1,250.30 over');assert.deepEqual(errors,[]);
 if(process.env.BIJLI_TEST_URL){
   await act('switch');await nav('history');await act('reset');await save();await contains('What runs');
 }
 console.log('Directory, logs, deletion, backup, recovery, persistence and isolation passed at',width);
 await p.close()
}
(async()=>{
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--disable-gpu']});
 try{
 if(process.env.BIJLI_TEST_URL){
   for(const width of [1366,360])await check(b,process.env.BIJLI_TEST_URL,width,true);
   return;
 }
 await check(b,'http://127.0.0.1:'+srv.address().port,1366,true);
 await check(b,pathToFileURL(require.resolve('../index.html')).href,360,false);
 }finally{await b.close();srv.close()}
})().catch(e=>{console.error(String(e.stack).slice(0,700));process.exit(1)});
