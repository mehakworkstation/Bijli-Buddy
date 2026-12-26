'use strict';
// The server and the standalone build both use this calculation module.
const Energy = (function(){
  const round = v => Math.round((v + Number.EPSILON)*100)/100;
  const slab = [[100,22.44,275],[200,28.91,300],[300,33.10,350],[400,36.46,400],
    [500,38.95,500],[600,40.22,675],[700,41.85,675],[Infinity,47.20,675]];
  const valid=(ok,msg)=>{if(!ok)throw new Error(msg)};
  function number(v,min,max,label,whole=false){
    valid(Number.isFinite(v)&&v>=min&&v<=max&&(!whole||Number.isInteger(v)),label+' must be '+(whole?'a whole number ':'')+'between '+min+' and '+max+'.');
    return v;
  }
  function str(s,max=48){
    valid(typeof s==='string'&&s.trim().length>0&&s.length<=max,'Enter a name of 1–'+max+' characters.');
    return s.trim();
  }
  function list(v,n){valid(Array.isArray(v)&&v.length<=n,'Too many entries or invalid list. Limit '+n+'.');return v}
  function option(v,allowed){valid(allowed.includes(v),'Choose a valid option.');return v}
  function initial(example=false){
    return {
      appliances:example?[['Ceiling fan',75,3,10],['Fridge',150,1,8],['LED bulb',10,6,5],['Iron',1000,1,0.5],['Air conditioner',1200,1,3]].map(([name,watts,qty,hours])=>({name,watts,qty,hours,days:30})):[],
      planner:{budget:null,limit:null},days:30, source:'appliances',meter:null,
      tariff:{category:'standard',kw:2,peak:30,mdi:0,variable:0,extras:0,tax:0},
      feeder:example?'MALIR CITY|AIRPORT 2':'', outages:[],history:[]
    };
  }
  function normalize(s,rows){
    valid(s&&typeof s==='object'&&s.tariff,'Invalid household data.');
    const days=number(s.days,1,35,'Cycle days',true);
    const appliances=list(s.appliances,100).map(a=>({
      ...(a.flexible===undefined?{}:{flexible:option(a.flexible,[true,false])}),
      name:str(a.name),watts:number(a.watts,0.01,50000,'Watts'),qty:number(a.qty,1,100,'Quantity',true),
      hours:number(a.hours,0.01,24,'Daily hours'),days:number(a.days,1,days,'Active days',true)
    }));
    const source=option(s.source,['appliances','meter']);
    let meter=null;
    if(s.meter){
      const start=number(s.meter.start,0,1e9,'Previous reading');
      meter={start,end:number(s.meter.end,start,1e9,'Current reading'),elapsed:number(s.meter.elapsed,1,days,'Elapsed days',true)};
    }
    valid(source!=='meter'||meter,'Add a meter reading first.');
    const t=s.tariff;
    const tariff={category:option(t.category,['standard','protected','lifeline','tou']),kw:number(t.kw,.1,100,'Sanctioned load'),
      peak:number(t.peak,0,100,'Peak percentage'),mdi:number(t.mdi,0,100,'MDI'),
      variable:number(t.variable,-100,100,'Adjustment per unit'),extras:number(t.extras,-1e6,1e6,'Other charges'),tax:number(t.tax,0,100,'Tax percentage')};
    valid(s.feeder===''||rows.some(r=>key(r)===s.feeder),'Select a feeder from the directory.');
    const outages=list(s.outages,200).map(o=>{
      const start=number(o.start,1,Date.now()+120000,'Start time',true);
      const stop=o.stop===null?null:number(o.stop,start,Date.now()+120000,'Restoration time',true);
      return {start,stop,place:str(o.place,128)};
    });
    valid(outages.filter(x=>x.stop===null).length<=1,'An outage is already running.');
    const history=list(s.history,120).map(h=>({period:str(h.period,24),units:number(h.units,0,1e11,'Saved consumption'),total:number(h.total,-1e15,1e15,'Saved bill'),category:option(h.category,['Standard','Protected','Time of use','Lifeline']),source:option(h.source,['appliances','meter'])}));
    valid(history.every(h=>/^\d{4}-(0[1-9]|1[0-2])$/.test(h.period))&&new Set(history.map(h=>h.period)).size===history.length,'Invalid or repeated billing month.');
    const goals=s.planner===undefined?{budget:null,limit:null}:s.planner;
    valid(goals&&typeof goals==='object','Invalid budget planner settings.');
    const budget=goals.budget===null?null:number(goals.budget,0,1e9,'Monthly budget');
    valid(budget===null||round(budget)===budget,'Enter at most two decimal places for your budget.');
    const limit=option(goals.limit,[null,50,100,200,300,400,500,600,700]);
    return {days,appliances,source,meter,tariff,feeder:s.feeder,outages,history,planner:{budget,limit}};
  }
  function invoice(kwh,t){
    const units=Math.round(kwh), details=[];
    let fixedRate,load=t.kw,category=t.category,note='';
    if(category==='lifeline'&&(units>100||t.kw>1)){
      category=units<=200?'protected':'standard';
      note='Above the lifeline limit. '+(category==='protected'?'Assumes you qualify for protected rates.':'Using standard rates.');
    }
    if(category==='protected'&&units>200){category='standard';note='Above 200 units. Standard rates apply in this estimate.'}
    function add(label,n,rate){details.push({label,units:n,rate,amount:round(n*rate)})}
    if(category==='tou'){
      const peak=round(units*t.peak/100);
      add('Peak',peak,46.85);add('Off-peak',round(units-peak),34.53);
      fixedRate=675;load=Math.max(t.kw/2,t.mdi);
    }else if(category==='lifeline'){
      add('Lifeline',units,units<=50?3.95:7.74);fixedRate=0;
    }else if(category==='protected'){
      add('First 100 units',Math.min(units,100),10.54);
      if(units>100)add('Next 100 units',units-100,13.01);
      fixedRate=units<=100?200:300;
    }else{
      const [,rate,f]=slab.find(r=>units<=r[0]);fixedRate=f;add('All units',units,rate);
    }
    const energy=round(details.reduce((sum,row)=>sum+row.amount,0)),fixed=round(fixedRate*load);
    const adjustments=round(units*t.variable),tax=round(Math.max(0,energy+fixed+adjustments)*t.tax/100);
    return {units,category,details,energy,fixed,fixedRate,load,adjustments,tax,extras:round(t.extras),total:round(energy+fixed+adjustments+tax+round(t.extras)),note};
  }
  const key=r=>r.name+'|'+r.grid;
  function status(cuts,now=Date.now()){
    const d=new Date(now+5*3600000),m=d.getUTCHours()*60+d.getUTCMinutes();
    const spans=cuts.flatMap(([start,end])=>[-1440,0,1440].map(shift=>[start+shift,end+shift+(end<start?1440:0)]))
      .sort((a,b)=>a[0]-b[0]);
    const active=spans.find(([a,b])=>a<=m&&m<b);
    const next=spans.find(([a])=>a>m);
    const change=active?active[1]:next[0];
    return {m,off:!!active,minutes:change-m,change:change%1440,tomorrow:change>=1440,minutesOff:cuts.reduce((v,[a,b])=>v+(b-a+1440)%1440,0)};
  }
  // Use the same invoice as the Bill screen, including fixed costs and credits.
  function boundaries(t){
    if(t.category==='tou')return [];
    const bands=slab.slice(0,-1).map(b=>b[0]);
    if(t.category==='lifeline'&&t.kw<=1)bands.unshift(50);
    return bands;
  }
  function budgetCeiling(budget,t){
    if(budget===null)return {units:null};
    // Large signed adjustments can make total cost fall as use increases.
    // In that case a single "safe below this many units" estimate is misleading.
    const floorRate=t.category==='tou'?34.53:t.category==='lifeline'?3.95:t.category==='protected'?10.54:22.44;
    if(t.variable+floorRate<0.1)return {units:null,error:'credit'};
    const base=invoice(0,t).total;
    if(base>budget)return {units:null,error:'fixed',base};
    let low=0,high=1;
    while(invoice(high,t).total<=budget){low=high;high*=2}
    while(high-low>1){
      const mid=Math.floor((low+high)/2);
      if(invoice(mid,t).total<=budget)low=mid;else high=mid
    }
    return {units:low,cost:invoice(low,t).total,nextCost:invoice(low+1,t).total};
  }
  function devicePolicy(a){
    const name=a.name.toLowerCase();
    const essential=/(fridg|freez|refrig|medical|health|oxygen|ventilat|dialys|cpap|bi.?pap|medicin|life.?support|insulin|nebuliz|incubat|vaccine|security|smoke alarm)/.test(name);
    const flexible=/^(air conditioner|ac|ceiling fan|fan|led bulb|iron|television|tv|laptop|washing machine|room heater|electric kettle|microwave|lights?)$/.test(name);
    return {essential,allow:!essential&&(a.flexible??flexible)};
  }
  function plan(s,kwh,bill,used,values){
    const t=s.tariff,{budget,limit}=s.planner;
    const meter=s.source==='meter',elapsed=meter?s.meter.elapsed:0;
    const remaining=s.days-elapsed,spent=meter?used:0;
    const bands=boundaries(t),ceiling=budgetCeiling(budget,t);
    const activeLimit=bands.includes(limit)?limit:null;
    const caps=[activeLimit,ceiling.units].filter(x=>x!==null);
    const cap=caps.length?Math.min(...caps):null;
    const left=cap===null?null:round(Math.max(0,cap-spent));
    const perDay=left===null||!remaining?null:Math.floor((left*100+1e-7)/remaining)/100;
    const nearest=bands.length&&bill?bands.reduce((n,v)=>Math.abs(kwh-v)<Math.abs(kwh-n)?v:n):null;
    const boundary=activeLimit??nearest;
    const jump=boundary===null?null:round(invoice(boundary+1,t).total-invoice(boundary,t).total);
    const progress=cap===null?null:round(cap-kwh);
    const delta=budget===null||!bill?null:round(bill.total-budget);
    const info={budget,limit:activeLimit,bands,ceiling,cap,meter,spent,remaining,left,perDay,
      boundary,jump,progress,delta,steps:[],after:kwh,afterBill:bill?.total??null,saving:0};
    if(!bill)return {...info,status:'empty'};
    if(!remaining)return {...info,status:'closed'};
    if(ceiling.error)return {...info,status:ceiling.error};
    if(t.variable<0&&budgetCeiling(0,t).error==='credit')return {...info,status:'credit'};
    if(cap!==null&&spent>cap)return {...info,status:'past'};
    const needed=cap===null?0:round(Math.max(0,kwh-cap));
    // Prefer the largest saving for each minute of changed daily routine.
    // Without future dates for intermittent use, only count guaranteed days left.
    const candidates=s.appliances.map((a,i)=>{
      const days=Math.max(0,a.days-elapsed);
      const perMinute=days*a.watts*a.qty/60000;
      const maxMinutes=Math.floor((a.hours-Math.max(0.01,a.hours/3))*60+1e-8);
      return {i,a,days,perMinute,maxMinutes};
    }).filter(x=>devicePolicy(x.a).allow&&x.days&&x.maxMinutes>0)
      .sort((x,y)=>y.perMinute-x.perMinute||x.i-y.i);
    let reduction=0;
    const raw=meter?kwh:values.reduce((v,n)=>v+n,0);
    const revised=values.slice();
    for(const {i,a,days,perMinute,maxMinutes} of candidates){
      const room=Math.floor((raw-spent-reduction+1e-8)/perMinute);
      const mins=Math.min(maxMinutes,room,needed?
        Math.ceil((raw-reduction-cap)/perMinute-1e-8):60);
      if(mins<=0)continue;
      const hours=+(a.hours-mins/60).toFixed(9);
      const saved=mins*perMinute;
      // Recompute in the same order as a real edit at half-unit boundaries.
      revised[i]=a.qty*a.watts*hours*a.days/1000;
      const projected=meter?round(Math.max(spent,raw-reduction-saved)):
        round(revised.reduce((sum,x)=>sum+x,0));
      if(!needed&&invoice(projected,t).total>=bill.total){revised[i]=values[i];continue}
      reduction+=saved;
      info.steps.push({index:i,days,minutes:mins,hours,units:round(saved)});
      info.after=projected;
      if(!needed||projected<=cap)break;
    }
    info.afterBill=invoice(info.after,t).total;
    info.saving=round(bill.total-info.afterBill);
    info.reduction=round(kwh-info.after);
    info.shortfall=cap===null?null:round(Math.max(0,info.after-cap));
    info.status=cap===null?'suggestion':!needed?'onTrack':info.shortfall>0?'partial':'reachable';
    return info;
  }
  function evaluate(raw,rows){
    const s=normalize(raw,rows);
    const values=s.appliances.map(a=>a.qty*a.watts*a.hours*a.days/1000);
    const total=round(values.reduce((a,b)=>a+b,0));
    const used=s.meter?round(s.meter.end-s.meter.start):null;
    const projected=s.meter?round((s.meter.end-s.meter.start)*s.days/s.meter.elapsed):null;
    const kwh=s.source==='meter'?projected:total;
    const feeder=rows.find(r=>key(r)===s.feeder);
    const bill=s.source==='meter'||values.length?invoice(kwh,s.tariff):null;
    return {state:s,values:values.map(round),total,used,projected,kwh,daily:round(kwh/s.days),
      bill,plan:plan(s,kwh,bill,used,values),feeder:feeder||null,clock:feeder?status(feeder.cuts):null};
  }
  return {initial,normalize,evaluate,key,status,invoice,round,devicePolicy};
})();
if(typeof module!=='undefined')module.exports=Energy;
