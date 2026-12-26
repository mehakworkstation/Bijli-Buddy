const test=require('node:test'),a=require('node:assert/strict');
const E=require('../energy'),rows=require('../data/feeders.json');
const tariff=(category='standard',kw=2)=>({...E.initial().tariff,category,kw});
const run=x=>E.evaluate(x,rows);
const pkt=m=>Date.parse('2026-12-26T00:00:00+05:00')+60000*m;
test('Empty home has no implied consumption or estimate',()=>{
 const home=run(E.initial());a.equal(home.bill,null);a.equal(home.total,0);a.equal(home.feeder,null)
});
test('Example appliance breakdown, whole-unit rounding and exact charges',()=>{
 const r=run(E.initial(true));
 a.deepEqual(r.values,[67.5,36,9,15,108]);a.equal(r.total,235.5);a.equal(r.daily,7.85);
 a.equal(r.bill.units,236);a.equal(r.bill.energy,7811.60);a.equal(r.bill.fixed,700);a.equal(r.bill.total,8511.60)
});
test('Reducing AC by an hour crosses the 200 unit boundary',()=>{
 const s=E.initial(true);s.appliances[4].hours=2;
 const r=run(s);a.equal(r.total,199.5);a.equal(r.bill.units,200);a.equal(r.bill.total,6382)
});
test('Standard band transitions change the rate on all units',()=>{
 const bands=[[22.44,275],[28.91,300],[33.10,350],[36.46,400],[38.95,500],[40.22,675],[41.85,675],[47.20,675]];
 bands.forEach(([rate,fixed],i)=>{for(const n of [100*i+1,100*i+100]){
 const r=E.invoice(n,tariff());a.equal(r.fixed,2*fixed);a.equal(r.energy,Number((rate*n).toFixed(2)))}})
});
test('Protected first slab, incremental rate and cutoff',()=>{
 const t=tariff('protected');a.equal(E.invoice(100,t).total,1454);a.equal(E.invoice(200,t).energy,2355);
 a.equal(E.invoice(201,t).category,'standard')
});
test('Lifeline thresholds, one kW condition and rollover',()=>{
 const t=tariff('lifeline',1);a.equal(E.invoice(50,t).total,197.50);a.equal(E.invoice(51,t).total,394.74);
 a.equal(E.invoice(101,t).category,'protected');a.equal(E.invoice(50,{...t,kw:2}).category,'protected')
});
test('Time of use split and both branches of demand calculation',()=>{
 const t={...tariff('tou',6),peak:25,mdi:2},r=E.invoice(100,t);
 a.equal(r.fixed,2025);a.equal(r.energy,3761);a.equal(E.invoice(100,{...t,mdi:4}).fixed,2700)
});
test('Signed adjustment, manual tax and credit',()=>{
 const r=E.invoice(100,{...tariff(),variable:-1,tax:10,extras:-45});
 a.equal(r.adjustments,-100);a.equal(r.tax,269.4);a.equal(r.total,2918.4)
});
test('Meter extrapolation stays independent of appliances',()=>{
 const s=E.initial(true);s.meter={start:4321,end:4401,elapsed:10};s.source='meter';
 a.equal(run(s).used,80);a.equal(run(s).kwh,240);s.meter.elapsed=30;a.equal(run(s).kwh,80);
 s.source='appliances';a.equal(run(s).kwh,235.5)
});
test('Reject broken readings, invalid backups, appliance limits and duplicate running outages',()=>{
 const c=E.initial(true);
 for(const bad of [{source:'meter'},{meter:{start:10,end:9,elapsed:1}},{days:-1},{feeder:'xyz'},
 {tariff:{...c.tariff,category:'unknown'}},{outages:Array(2).fill({start:1,stop:null,place:'Home'})},
 {history:[{period:'2026-13',category:'Standard',source:'meter',units:1,total:1}]}])
 a.throws(()=>run({...c,...bad}));
 for(const bad of [{qty:0},{qty:0.5},{hours:25},{watts:NaN},{name:' '},{days:31}])
 a.throws(()=>run({...c,appliances:[{...c.appliances[0],...bad}]}))
});
test('Snapshot integrity and all 2,604 start/end boundaries in PKT',()=>{
 a.equal(rows.length,651);a.equal(new Set(rows.map(E.key)).size,651);a.equal(new Set(rows.map(r=>r.grid)).size,55);
 for(const r of rows){
 a.equal(r.cuts.length,4);a.ok(r.name&&r.grid);
 for(const [start,end] of r.cuts){
  a.ok(start>=0&&end>=0&&start<1440&&end<1440);
  const t=E.status(r.cuts,pkt(start));a.ok(t.off,r.name);a.equal(t.change,end,r.name);
  a.ok(!E.status(r.cuts,pkt(end)).off,r.name);
 }}
});
test('Cross-midnight outage, next day, and time zone independence',()=>{
 const cuts=[[1410,60],[600,650]];
 a.equal(E.status(cuts,pkt(0)).minutes,60);a.equal(E.status(cuts,pkt(1430)).tomorrow,true);
 a.equal(E.status(cuts,pkt(60)).minutes,540);a.equal(E.status(cuts,pkt(60)).minutesOff,140);
 a.equal(E.status([[90,120]],pkt(1439)).minutes,91)
});
test('Malir City published windows and next change',()=>{
 const r=run(E.initial(true));a.deepEqual(r.feeder.cuts,[[755,815],[905,1025],[1085,1205],[1265,1325]]);
 a.equal(E.status(r.feeder.cuts,pkt(754)).minutes,1);a.equal(r.clock.minutesOff,360)
});
