'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const E=require('../energy'),rows=require('../data/feeders.json');
const run=s=>E.evaluate(s,rows),plan=s=>run(s).plan;
function home(budget=6500,limit=200){
 const s=E.initial(true);s.planner={budget,limit};return s
}
function meter(used,elapsed=24){
 const s=home();s.source='meter';s.meter={start:1200,end:1200+used,elapsed};return s
}
test('Old backups acquire empty targets, never a new budget',()=>{
 const s=home();delete s.planner;
 a.deepEqual(run(s).state.planner,{budget:null,limit:null});a.equal(run(s).bill.total,8511.6)
});
test('Model rejects bad limits, negative rupees, fake device permissions and fractional paisa',()=>{
 for(const budget of ['5000',Infinity,-1,6000.005,1e10])a.throws(()=>plan(home(budget)));
 for(const limit of [0,150,201,'200',-1,Infinity])a.throws(()=>plan(home(null,limit)));
 const s=home();s.appliances[0].flexible=1;a.throws(()=>plan(s))
});
test('Apply the demo advice and reproduce the exact forecast without mutating the original',()=>{
 const s=home(),p=plan(s);a.equal(p.ceiling.units,200);a.equal(p.cap,200);a.equal(p.delta,2011.6);
 a.equal(p.jump,971.10);a.equal(p.remaining,30);a.equal(p.perDay,6.66);
 a.equal(p.status,'reachable');a.equal(p.after,199.5);a.equal(p.afterBill,6382);a.equal(p.saving,2129.60);
 a.deepEqual(p.steps,[{index:4,days:30,minutes:60,hours:2,units:36}]);
 a.equal(s.appliances[4].hours,3);s.appliances[4].hours=2;
 a.equal(run(s).bill.total,p.afterBill);a.equal(plan(s).status,'onTrack')
});
test('Budget-only caps cross each slab at the exact price of one more billed unit',()=>{
 const s=home(null,null);
 for(const category of ['standard','protected','lifeline','tou']){
  Object.assign(s.tariff,{category,kw:category==='lifeline'?1:2,mdi:2.3,peak:32.5,variable:-1.07,extras:22,tax:18});
  for(const u of [1,49,50,51,99,100,101,199,200,201,299,300,400,500,600,700,701,2300]){
   const cost=E.invoice(u,s.tariff).total;s.planner.budget=cost;
   a.equal(plan(s).cap,u);s.planner.budget=+(cost-.01).toFixed(2);a.equal(plan(s).cap,u-1)
  }
 }
});
test('No invented energy allowance when even the base cost exceeds the target',()=>{
 const s=home(549.99,null);a.equal(plan(s).status,'fixed');a.equal(plan(s).ceiling.base,550);
 a.equal(plan(s).cap,null);a.equal(plan(s).steps.length,0);
 s.planner.budget=550;a.equal(plan(s).cap,0);a.equal(plan(s).perDay,0)
});
test('Invalid inverse for a credit larger than the energy rate is explained',()=>{
 const s=home();s.tariff.variable=-30;a.equal(plan(s).status,'credit');a.equal(plan(s).steps.length,0)
});
test('Tighter target wins, time-of-use does not invent a slab',()=>{
 const s=home(10000,200);a.equal(plan(s).cap,200);s.planner.budget=3000;a.ok(plan(s).cap<200);
 s.planner.budget=null;s.tariff.category='tou';a.equal(plan(s).limit,null);a.equal(plan(s).boundary,null);
 s.tariff.category='lifeline';s.tariff.kw=1;a.ok(plan(s).bands.includes(50))
});
test('170 units after day 24 allows 5/day, needs a 105-minute change for 6 days',()=>{
 const s=meter(170),p=plan(s);a.equal(p.perDay,5);a.equal(p.left,30);a.equal(p.spent,170);a.equal(p.remaining,6);
 a.equal(p.steps.length,1);a.equal(p.steps[0].minutes,105);a.equal(p.steps[0].hours,1.25);
 a.equal(p.after,199.9);a.equal(p.saving,1368.3);a.equal(run(s).projected,212.5);
 a.deepEqual(s.meter,{start:1200,end:1370,elapsed:24})
});
test('Meter data never changes retrospectively, no suggestions for closed or exceeded cycles',()=>{
 const a1=plan(meter(205));a.equal(a1.status,'past');a.equal(a1.left,0);a.equal(a1.steps.length,0);
 const a2=plan(meter(205,30));a.equal(a2.status,'closed');a.equal(a2.perDay,null);a.equal(a2.steps.length,0);
 const m=meter(170);m.appliances=[];a.equal(plan(m).status,'partial');a.equal(plan(m).shortfall,12.5)
});
test('Sparse-use devices cannot be assigned more days than remain',()=>{
 const s=meter(170);s.appliances=s.appliances.slice(-1);s.appliances[0].days=24;a.equal(plan(s).steps.length,0);
 s.appliances[0].days=26;a.equal(plan(s).steps[0].days,2);a.equal(plan(s).status,'partial')
});
test('Critical appliances are protected even with a forced opt-in, unknown devices default off',()=>{
 const s=home();s.appliances=['Fridge','Deep freezer','Medicine refrigerator','Medical pump','CPAP','Oxygen concentrator','Security camera','Chest freezer'].map(name=>({...s.appliances[4],flexible:true,name}));
 s.appliances.push({...s.appliances[0],name:'Custom equipment',flexible:false});
 a.equal(plan(s).steps.length,0);a.equal(plan(s).status,'partial');a.equal(E.devicePolicy({name:'Custom equipment'}).allow,false);
 const d=home();d.appliances[4].flexible=false;a.ok(!plan(d).steps.some(v=>[1,4].includes(v.index)))
});
test('Multiple-device plans recalculate tier changes once, without double-counting',()=>{
 const s=home(5000,null),p=plan(s);a.ok(p.steps.length>=2);
 for(const step of p.steps)s.appliances[step.index].hours=step.hours;
 a.equal(run(s).bill.total,p.afterBill);a.equal(p.saving,E.round(8511.6-p.afterBill));
 a.equal(p.shortfall,0);a.equal(p.status,'reachable');a.equal(p.afterBill,4994.32)
});
test('Empty profile can set a target without a manufactured forecast',()=>{
 const s=E.initial();s.planner={budget:6500,limit:null};const p=plan(s);
 a.equal(p.status,'empty');a.equal(p.cap,200);a.equal(p.steps.length,0);a.equal(p.afterBill,null)
});
test('10,000 deterministic scenarios match their reapplied appliance estimates',()=>{
 let seed=3356;
 const rand=limit=>{seed=seed*16807%2147483647;return seed/2147483647*limit};
 let changes=0;
 for(let i=0;i<10000;i++){
  const s=home(Math.floor(rand(8000)),i%2?200:null);s.feeder='';
  Object.assign(s.tariff,{category:['lifeline','protected','standard','tou'][i%4],kw:1+i%4,variable:-1.3,extras:-10,tax:i%16});
  for(const device of s.appliances){
   device.qty=Math.ceil(rand(4));device.hours=Math.ceil(rand(1000))/100;device.days=Math.ceil(rand(30))
  }
  const p=E.evaluate(s,[]).plan;
  for(const step of p.steps){
   const device=s.appliances[step.index];
   a.ok(E.devicePolicy(device).allow);a.ok(step.hours>=device.hours/3-1e-8);
   device.hours=step.hours;changes++
  }
  const r=E.evaluate(s,[]);
  a.equal(p.afterBill,r.bill.total);a.equal(p.after,r.kwh);
  if(p.status==='reachable')a.ok(p.after<=p.cap&&p.afterBill<=p.budget)
 }
 a.ok(changes>1000)
});
