'use strict';
const B=parent.Bridge,E=B.Energy,rows=B.feeders,$=x=>document.getElementById(x);
const tabs={overview:'Home',bill:'Bill',power:'Power cuts',history:'History'};
const categories={standard:'Standard',lifeline:'Lifeline',protected:'Protected',tou:'Time of use'};
const presets={'Ceiling fan':[75,10],'LED bulb':[10,5],'Fridge':[150,8],'Air conditioner':[1200,3],'Iron':[1000,0.5],'Washing machine':[500,1],'Water pump':[750,1],'Television':[80,3],'Laptop':[60,5],'Wi-Fi router':[12,24],'Electric kettle':[1800,0.2],'Room heater':[1500,2],'Microwave':[1200,0.25]};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const num=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
const money=v=>'Rs '+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const time=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
const dur=n=>n<60?n+' min':Math.floor(n/60)+' h'+(n%60?' '+(n%60)+' min':'');
const when=x=>new Date(x).toLocaleString('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const month=()=>new Date(Date.now()+18000000).toISOString().slice(0,7);
const button=(act,t,c='link',idx='')=>'<button type="button" class="'+c+'" data-act="'+act+'" data-i="'+idx+'">'+t+'</button>';
const line=(l,r)=>'<div class="item"><div>'+l+'</div><span class="num">'+r+'</span></div>';
const field=(n,label,val,min=0,max=100,step='any')=>'<label>'+label+'<input type="number" inputmode="decimal" step="'+step+'" required name="'+n+'" value="'+val+'" min="'+min+'" max="'+max+'"></label>';
const options=(obj,val)=>Object.entries(obj).map(([k,v])=>'<option value="'+esc(k)+'" '+(k===val?'selected':'')+'>'+esc(v)+'</option>').join('');
const heading=(h,p)=>'<h1>'+h+'</h1><p class="lead">'+p+'</p>';
const panel=(txt,c='')=>'<section class="panel '+c+'">'+txt+'</section>';
const panels=(l,r)=>'<div class="panels">'+panel(l)+panel(r)+'</div>';
const group=(l,r)=>'<div class="row">'+l+r+'</div>';
const title=(t,b='')=>group('<h2>'+t+'</h2>',b);
const note=t=>'<div class="note">'+t+'</div>';

const tariffLink='<a target="_blank" rel="noopener" href="https://ke.com.pk/wp-content/uploads/2026/02/SRO-279I-dated-Feb-12-2026-2.pdf#page=20">K-Electric tariff, Annex C ↗</a>';
const keLink='<a target="_blank" rel="noopener" href="https://ke.com.pk/load-shed-schedule/">Check with K-Electric ↗</a>';
let result,s,tab=B.tab,busy=false,submit,timeout;
function notify(msg){
 clearTimeout(timeout);$('toast').textContent=msg;$('toast').hidden=false;
 timeout=setTimeout(()=>$('toast').hidden=true,3500)
}
function dialog(t,body,go,label='Save'){
 $('fields').oninput=null;$('fields').onclick=null;$('save').disabled=false;
 $('fields').innerHTML='<h2 id="dialogTitle">'+t+'</h2>'+body;
 $('modal').setAttribute('aria-labelledby','dialogTitle');$('issue').textContent='';
 $('save').textContent=label;$('save').hidden=!go;submit=go;
 $('editor').querySelector('[data-act=cancel]').textContent=go?'Cancel':'Close';
 $('modal').showModal()
}
$('editor').onsubmit=async e=>{
 e.preventDefault();if(busy||!submit)return;
 const f=Object.fromEntries(new FormData(e.target));
 try{await submit(f)}catch(err){$('issue').textContent=err.message}
};
async function run(next,msg='',dest=tab){
 if(busy)return;
 busy=true;document.body.setAttribute('aria-busy','true');
 try{
  const r=await B.get(next);result=r;s=r.state;
  if($('modal').open)$('modal').close();
  if(tab!==dest||msg==='Appliance saved'||msg==='Hours updated'||msg==='Appliance removed')window.scrollTo(0,0);
  tab=dest;render();if(msg)notify(msg)
 }catch(err){
  const message=err.message==='Failed to fetch'?'Cannot reach the server. Check your connection and try again.':err.message;
  if($('modal').open)$('issue').textContent=message;
  else if(!s)$('main').innerHTML=heading('Could not load your home',esc(message))+button('retry','Try again','blue');
  else notify(message);
 }finally{busy=false;document.body.removeAttribute('aria-busy')}
}
function update(fn,msg,dest=tab){const next=structuredClone(s);fn(next);return run(next,msg,dest)}
const icons={
 'Ceiling fan':'<circle cx="16" cy="16" r="2.5"/><path d="M14 14C6-3 28-1 20 8L17 14M18 15C37 14 26 32 22 22L17 18M15 18C5 34-4 14 7 16L13 16"/>',
 'Fridge':'<rect x="7" y="3" width="18" height="25" rx="3"/><path d="M7 13h18M11 8v2m0 7v4m-1 7v2m12-2v2"/>',
 'LED bulb':'<path d="M12 22c0-5-5-6-5-12a9 9 0 0 1 18 0c0 6-5 7-5 12zm0 4h8m-6 4h4m-2-8v-8m-3-3 3 3 3-3"/>',
 'Air conditioner':'<rect x="2" y="5" width="28" height="14" rx="3"/><path d="M6 18v-4h20v4m-3-9h2M9 22q0 5-5 5m19-5q0 5 5 5M16 22v7"/>',
 'Iron':'<path d="M3 23q3-11 16-11h7l3 11zM4 27h25M12 6h10q4 0 4 6m-7 4h2"/>',
 'Washing machine':'<rect x="5" y="2" width="22" height="28" rx="3"/><circle cx="16" cy="19" r="7"/><path d="M5 9h22M9 6h4m9 0h1M9 19q3-3 7 0t7 0"/>',
 'Water pump':'<path d="M16 2Q6 15 6 20a10 10 0 0 0 20 0q0-5-10-18M11 20q0 4 4 5"/>',
 'Television':'<rect x="2" y="5" width="28" height="18" rx="3"/><path d="M10 27h12m-6-4v4"/>',
 meter:'<rect x="5" y="3" width="22" height="26" rx="4"/><path d="M10 9h12v6H10zm1 13h1m4 0h1m4 0h1"/>',
 plus:'<path d="M16 5v22M5 16h22"/>',plug:'<path d="M10 2v8m12-8v8M6 10h20v4a10 10 0 0 1-20 0zM16 24v6"/>'
};
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 32 32" width="28" height="28" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">'+(icons[n]||icons.plug)+'</svg>';
const shortcuts=['Ceiling fan','Air conditioner','Fridge','LED bulb','Washing machine','Television','Iron','Water pump'];
function devices(){
 const order=s.appliances.map((a,i)=>({a,i,v:result.values[i]})).sort((a,b)=>b.v-a.v);
 const cards=shortcuts.map((n,i)=>'<button class="quick" data-act="preset" data-i="'+i+'">'+icon(n)+'<span>'+({['Air conditioner']:'AC','Washing machine':'Washer'}[n]||n)+'</span><small>'+presets[n][0]+' W</small></button>').join('');
 const list=order.map(({a,i,v})=>{
  const pct=result.total?Math.min(100,100*v/result.total):0;
  return '<div class="device"><span class="deviceIcon">'+icon(a.name)+'</span><div class="devInfo"><b>'+esc(a.name)+'</b><small>'+a.qty+' × '+num(a.watts)+' W · '+num(a.hours)+' h/day · '+a.days+' days</small><div class="track"><i style="width:'+pct+'%"></i></div></div><div class="share">'+num(v)+' kWh<small>'+Math.round(pct)+'% of use</small></div><div class="deviceActions">'+button('edit','Edit','link',i)+button('delete','Remove','remove',i)+'</div></div>'
 }).join('');
 return '<section class="panel devices">'+title(order.length?'Appliances':'Add an appliance',button('add',order.length?'+ Add':'+ Other','blue'))+
 (order.length?'<p>'+num(result.total)+' kWh per cycle · ranked by electricity use</p>'+list:'<p>Choose a device, then adjust its watts and hours.</p><div class="shortcuts">'+cards+'</div>')+'</section>'
}
function scene(){
 const b=result.bill,m=s.source==='meter';
 return '<section class="panel sunset">@@CITY@@<div class="story"><div class="eyebrow">Estimated monthly bill</div>'+
 (b?'<h1>'+money(b.total)+'</h1><p>'+num(result.kwh)+' kWh · '+num(result.daily)+' kWh/day</p><small>'+(m?'Meter forecast':'Appliances')+' · '+categories[b.category]+'</small>':
 '<h1>What runs<br>in your home?</h1><p>Start with an appliance<br>or two meter readings.</p>')+
 '<div class="group">'+(b?button('bill','View breakdown →','contrast'):button('add','+ Add appliance','contrast'))+'</div></div></section>'
}
function meterCard(){
 const m=s.meter;
 return '<section class="panel meterCard"><div class="group">'+icon('meter')+'<h2>Meter readings</h2></div>'+
 (m?'<p><b>'+num(result.projected)+' kWh</b> forecast from '+num(result.used)+' units in '+m.elapsed+' days.</p>':'<p>Enter two readings to estimate the full month. No photo needed.</p>')+
 button(m?'meter':'read',m?'Review readings →':'Enter readings →','link')+'</section>'
}
function cutCard(){
 const active=s.outages.find(o=>o.stop===null);
 return (active?'<div class="note">'+group('Outage logged at '+when(active.start).slice(-5)+' PKT',button('outage','Power is back','blue'))+'</div>':'')+scheduleSummary()
}
function scheduleSummary(){
 const f=result.feeder;
 if(!f)return '<div class="cutBlank">'+title('Power cuts','<small>'+when(Date.now()).slice(-5)+' PKT</small>')+
 '<div class="cutQuery"><p>When is the next cut?</p></div><small>Find the feeder on your K-Electric bill or in KE Live to see today’s schedule.</small>'+button('power','Find my feeder →','outline')+'</div>';
 const t=E.status(f.cuts);
 return title('Power cuts',button('power','Schedule →'))+'<p>'+esc(f.name)+' · '+esc(f.grid)+'</p><small>'+(t.off?'Scheduled cut ends':'Next scheduled cut')+(t.tomorrow?' tomorrow':'')+' · PKT</small><div class="next"><strong class="big">'+time(t.change)+'</strong><span class="pill">in '+dur(t.minutes)+'</span></div>'+timeline(f,t)+'<small>Orange marks scheduled cuts · '+dur(t.minutesOff)+'/day</small>'
}
function overview(){
 return '<div class="cityline"><span>Karachi &nbsp; / &nbsp; '+(B.demo?'Example home':'My home')+'</span>'+'<div class="planGroup">'+planButton()+button('cycle',s.days+'-day cycle · Edit')+'</div></div><div class="homeGrid">'+scene()+
 '<section class="panel today"><div id="clock">'+cutCard()+'</div></section>'+devices()+
 '<div class="extra">'+(s.appliances.length?simulation():'')+meterCard()+'</div></div>'
}
function timeline(f,t){
 const bars=f.cuts.flatMap(([a,b])=>a<b?[[a,b]]:[[a,1440],[0,b]]).map(([a,b])=>'<i style="left:'+a/14.4+'%;width:'+(b-a)/14.4+'%"></i>').join('');
 return '<div class="timeline" role="img" aria-label="Orange shows planned power cuts. The marker shows Karachi time.">'+bars+'<b style="left:'+t.m/14.4+'%"></b></div><div class="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>'
}
function simulation(){
 return panel(title('What if you used less?')+'<p>'+(s.source==='meter'?'This compares appliance costs. Your bill still uses the meter.':'Try different hours to see the change in your bill.')+'</p><div class="two"><label>Appliance<select id="what">'+s.appliances.map((a,i)=>'<option value="'+i+'">'+esc(a.name)+'</option>').join('')+'</select></label><label>Hours per day <input id="hrInput" type="number" inputmode="decimal" step="0.01" min="0.01" max="24"></label></div><input aria-label="Adjust hours per day" id="hours" type="range" step="0.01" min="0.01" max="24"><div id="preview"></div>'+button('apply','Apply hours','blue'),'savings')
}
function preview(reset=false){
 const i=+$('what').value,a=s.appliances[i];if(reset)$('hours').value=a.hours;
 const hrs=+$('hours').value;
 if(document.activeElement!==$('hrInput'))$('hrInput').value=hrs;
 $('main').querySelector('[data-act=apply]').disabled=false;
 const copy=structuredClone(s);copy.appliances[i].hours=hrs;copy.source='appliances';
 const k=E.evaluate(copy,rows),base=E.invoice(result.total,s.tariff),delta=E.round(base.total-k.bill.total);
 $('preview').innerHTML=note(num(result.total)+' → '+num(k.total)+' kWh &nbsp; · &nbsp; '+money(base.total)+' → '+money(k.bill.total)+'<br><strong>'+(delta>0?money(delta)+' less':delta<0?money(-delta)+' more':'No change to rounded bill')+'</strong>');
}
function meter(){
 const m=s.meter;
 return heading('Meter readings','Use the cumulative kWh reading from your last bill and the latest reading on the same meter.')+
 panels(title('Readings',button('read',m?'Edit readings':'+ Add readings','blue'))+
 (m?line('Previous',num(m.start))+line('Current',num(m.end))+line('Days elapsed',m.elapsed+' of '+s.days)+line('Units used',num(result.used)+' kWh')+button('clearMeter','Remove readings','remove'):'<p>No photo or account number needed. Enter the numbers directly.</p>'),
 title('Cycle forecast',button('cycle','Edit cycle'))+(m?'<span class="value">'+num(result.projected)+' kWh</span><p>'+num(result.used)+' units over '+m.elapsed+' days, extended to '+s.days+' days.</p>'+
 (s.appliances.length?note('Appliance estimate: '+num(result.total)+' kWh<br>Difference: '+num(E.round(result.projected-result.total))+' kWh'):'')+
 (s.source==='meter'?button('bill','See estimated bill →'):button('useMeter','Use meter for bill','blue')):'<p>A partial cycle is projected at the same daily rate. For a complete bill, set the elapsed days equal to the billing cycle.</p>'))+
 note('Use an import meter with a multiplier of 1. Solar exports, meter changes and rollovers are outside this estimate.')
}
function bill(){
 const b=result.bill,t=s.tariff;
 const choices='<div class="group">'+button('useDevices','Appliances',s.source==='appliances'?'blue':'')+button('useMeter','Meter',s.source==='meter'?'blue':'')+button('meter','Readings →')+'</div>';
 const settings=title('Tariff settings',button('rates','Edit tariff'))+line('Selected category',categories[t.category])+line('Sanctioned load',t.kw+' kW')+
 (t.category==='tou'?line('Peak share',t.peak+'%')+line('Maximum demand',t.mdi+' kW'):'')+
 line('Adjustment per unit',money(t.variable))+line('Tax estimate',t.tax+'%')+line('Other charges / credits',money(t.extras))+
 '<p><small>Base rates from February 2026. Add your tax estimate, monthly adjustments and other charges from a recent bill. Actual charges may differ.</small></p>'+tariffLink;
 return group('<div class="planGroup">'+planButton()+button('cycle',s.days+'-day cycle · Edit')+'</div>',choices)+heading(b?money(b.total):'Monthly bill',b?b.units+' billed units · '+categories[b.category]+' · '+s.days+' days · '+(s.source==='meter'?'Meter projection':'Appliance model'):'Choose your tariff and enter some usage to see the breakdown.')+
 (b?.note?note(b.note):'')+
 panels(title('Charges',b?button('archive','Save month','blue'):'')+(b?b.details.map(d=>line(d.label+'<br><small>'+num(d.units)+' × '+money(d.rate)+'</small>',money(d.amount))).join('')+
 line('Fixed charge<br><small>'+num(b.load)+' kW × '+money(b.fixedRate)+'</small>',money(b.fixed))+
 line('Per-unit adjustments',money(b.adjustments))+line('Estimated tax',money(b.tax))+line('Other charges / credits',money(b.extras))+
 line('<strong>Estimated total</strong>',money(b.total))+'<p><small>Monthly kWh rounded to the nearest whole unit. Zero adjustments mean only base energy and fixed charges are shown.</small></p>':
 '<p>Enter appliance use or meter readings to calculate this estimate.</p>'+button('add','Add appliance','blue')+button('read','Add readings','')),settings)
}

function clock(){
 const f=result.feeder;
 if(!f)return title('Your schedule')+'<p>Select your feeder to see the next scheduled cut. Check its name on your bill or in KE Live.</p>'+keLink;
 const t=E.status(f.cuts);
 return title(esc(f.name),button('forget','Clear'))+'<small>'+esc(f.grid)+' · '+time(t.m)+' PKT</small>'+
 '<p>'+(t.off?'Scheduled cut ends':'Next scheduled cut')+(t.tomorrow?' tomorrow':'')+'</p><strong class="big">'+time(t.change)+'</strong> &nbsp; <span class="pill">in '+dur(t.minutes)+'</span>'+
 timeline(f,t)+'<small>Orange marks planned cuts · '+dur(t.minutesOff)+' per day</small>'+
 [...f.cuts].sort((x,y)=>x[0]-y[0]).map(([a,b])=>line(time(a)+' – '+time(b)+(b<a?' (+1 day)':''),dur((b-a+1440)%1440))).join('')+'<p><small>Published schedule, effective 23 Oct 2026. Actual power may differ.</small></p>'
}
function matches(){
 const words=$('search').value.trim().toLowerCase().split(/\s+/),grid=$('grid').value;
 const found=rows.map((r,i)=>({r,i})).filter(({r})=>(!grid||r.grid===grid)&&words.every(w=>E.key(r).toLowerCase().includes(w)));
 $('count').textContent=found.length+' matches';
 $('matches').innerHTML=found.slice(0,60).map(({r,i})=>'<button data-act="choose" data-i="'+i+'" aria-pressed="'+(s.feeder===E.key(r))+'"><span>'+esc(r.name)+'</span><small>'+esc(r.grid)+'</small></button>').join('')+(found.length>60?'<p>Showing the first 60. Type more of the name to narrow the list.</p>':'')+(!found.length?'<p>No match in this snapshot. Try another spelling or check KE Live.</p>':'');
}
function outageLog(){
 const current=s.outages.find(o=>!o.stop);
 return title('Actual outages',button('outage',current?'Power is back':'Power went out','blue'))+
 '<p>Record power cuts at home, even when they fall outside the schedule. Times use Karachi time.</p>'+
 (s.outages.length?s.outages.map((o,i)=>'<div class="item"><div><strong>'+esc(o.place)+'</strong><small>'+when(o.start)+' – '+(o.stop?when(o.stop):'Ongoing')+'</small></div><span class="num">'+dur(Math.floor(((o.stop||Date.now())-o.start)/60000))+'</span>'+button('dropLog','Remove','remove',i)+'</div>').join(''):'<small>No outages recorded.</small>')
}
function power(){
 return heading('Load-shedding schedule','Search by feeder or grid. The selected schedule repeats daily in Pakistan time.')+
 panels(title('Feeder directory','<small id="count"></small>')+'<div class="two"><label>Find a feeder<input type="search" placeholder="e.g. Malir City" id="search"></label><label>Grid<select id="grid"><option value="">All grids</option>'+[...new Set(rows.map(r=>r.grid))].sort().map(g=>'<option>'+esc(g)+'</option>').join('')+'</select></label></div><div id="matches"></div><small>651 entries in the published snapshot. '+keLink+'</small>','<div id="clock">'+clock()+'</div>')+
 panel('<div id="logs">'+outageLog()+'</div>','full')
}
function historyView(){
 return heading('Monthly history','Save an estimate under Bill to compare different cycles. Changing an appliance leaves past months intact.')+
 panel(title('Saved estimates',button('bill','Go to bill →'))+(s.history.length?s.history.map((h,i)=>'<div class="item"><div><strong>'+esc(h.period)+'</strong><small>'+esc(h.category)+' · '+h.source+'</small><div class="track"><i style="width:'+h.units*100/Math.max(1,...s.history.map(x=>x.units))+'%"></i></div></div><span class="num">'+num(h.units)+' kWh</span><span class="num">'+money(h.total)+'</span>'+button('dropMonth','Remove','remove',i)+'</div>').join(''):'<p>No months saved yet.</p>'))+
 panel(title('Household data')+'<p>Download a complete backup, or restore a previously downloaded JSON file. A restore replaces the currently open '+(B.demo?'example.':'household.')+'</p><div class="group">'+button('backup','Download backup','blue')+button('restore','Restore backup','')+(s.history.length?button('csv','Export CSV',''):'')+button('reset','Reset '+(B.demo?'example':'home'),'remove')+'</div>','full')
}
function render(){
 $('samples').hidden=$('labNav').hidden=false;
 $('samples').textContent=B.demo?'My home':'Try example';
 $('sampleInfo').hidden=!B.demo||tab==='overview';
 $('labNav').innerHTML=Object.entries(tabs).map(([k,v])=>'<button data-act="'+k+'" aria-pressed="'+(tab===k)+'">'+v+'</button>').join('');
 $('main').innerHTML=({overview,meter,bill,power,history:historyView})[tab]();
 if(B.previousHome&&['overview','history'].includes(tab)){
  $('main').insertAdjacentHTML('afterbegin',group('<span>A home saved in this browser is available.</span>',button('importLocal','Import saved home','link')));
 }
 $('storage').textContent=B.demo?'Example · Your saved home is unchanged.':B.web?'Saved for this browser on the server':B.storeOK?'Saved in this browser':'Temporary session · Download a backup before closing';
 if(tab==='power'){$('search').oninput=$('grid').onchange=matches;matches()}
 if($('what')){$('what').value=String(result.values.indexOf(Math.max(...result.values)));$('what').onchange=()=>preview(true);$('hours').oninput=()=>preview();
 $('hrInput').oninput=()=>{
  const h=+$('hrInput').value;
  if(h<.01||h>24){$('preview').textContent='Enter between 0.01 and 24 hours.';$('main').querySelector('[data-act=apply]').disabled=true;return}
  $('hours').value=h;preview()
 };
 $('hrInput').onchange=()=>{if(+$('hrInput').value>=.01&&+$('hrInput').value<=24)$('hrInput').value=$('hours').value};
 preview(true)}
}
function edit(i,useDevices=false){
 const a=s.appliances[i]||{name:'',watts:75,hours:8,qty:1,days:s.days};
 dialog(i<0?'Add appliance':'Edit appliance',
 '<label>Starting point<select id="preset"><option value="">Custom appliance</option>'+Object.keys(presets).map(n=>'<option>'+esc(n)+'</option>').join('')+'</select></label><label>Name<input required maxlength="48" name="name" placeholder="e.g. Bedroom fan" value="'+esc(a.name)+'"></label>'+
 '<div class="two">'+field('watts','Watts each',a.watts,0.01,50000)+field('qty','Quantity',a.qty,1,100,1)+field('hours','Hours per day',a.hours,0.01,24)+field('days','Days in use',a.days,1,s.days,1)+'</div><p>Presets are examples. Use actual average running watts and hours.</p><div id="subtotal" class="note"></div>',
 f=>update(n=>{
 const x={name:f.name,watts:+f.watts,qty:+f.qty,hours:+f.hours,days:+f.days};
 if(i>=0&&a.name===x.name&&a.flexible!==undefined)x.flexible=a.flexible;
 if(i<0)n.appliances.push(x);else n.appliances[i]=x;
 if(useDevices)n.source='appliances';
 },'Appliance saved','overview'),'Save appliance');
 const fields=$('editor').elements;
 const calc=()=>{$('subtotal').textContent=num(E.round(fields.watts.value*fields.qty.value*fields.hours.value*fields.days.value/1000))+' kWh per cycle'};
 $('fields').oninput=calc;
 $('preset').onchange=e=>{
  const k=e.target.value;if(!k)return;
  fields.namedItem('name').value=k;fields.watts.value=presets[k][0];fields.hours.value=presets[k][1];calc()
 };calc()
}

function rates(){
 const t=s.tariff;
 dialog('Residential tariff','<label>Category on your bill<select name="category">'+options(categories,t.category)+'</select></label>'+
 '<p id="rateInfo"></p>'+field('kw','Sanctioned load (kW)',t.kw,.1,100)+
 '<div id="tou" class="two">'+field('peak','Peak share (%)',t.peak)+field('mdi','MDI (kW)',t.mdi)+'</div>'+
 '<div class="two">'+field('variable','FCA + other Rs/unit',t.variable,-100,100)+field('tax','Estimated tax (%)',t.tax)+'</div>'+field('extras','Other charges or credits (Rs)',t.extras,-1000000,1000000)+
 '<p>Use negative values for credits. Tax applies to the energy, fixed and per-unit subtotal. Add other charges separately.</p>',
 f=>update(n=>{n.tariff={category:f.category,kw:+f.kw,peak:+f.peak,mdi:+f.mdi,variable:+f.variable,tax:+f.tax,extras:+f.extras}},'Tariff updated'));
 const select=$('editor').elements.category;
 select.onchange=()=>{
 $('tou').hidden=select.value!=='tou';
 $('rateInfo').textContent=({standard:'Non-time-of-use. One rate applies to all units in the current band.',protected:'Choose only if the previous six months each used at most 200 units and you qualify. Above 200 this estimate switches to standard.',lifeline:'For eligible single-phase homes up to 1 kW and 100 units. Check your last 12 months and your current bill.',tou:'Enter your peak share and maximum demand. Fixed charges use the higher of half the sanctioned load and MDI.'})[select.value]
 };select.onchange()
}
function download(name,text,type){
 const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function confirmChange(label,desc,fn){dialog(label,'<p>'+desc+'</p>',fn,'Confirm')}
function go(t){tab=t;render();window.scrollTo(0,0)}
document.addEventListener('click',async e=>{
 const el=e.target.closest('button[data-act]');if(!el||busy)return;
 const a=el.dataset.act,i=Number(el.dataset.i);
 if(Object.hasOwn(tabs,a))return go(a);
 switch(a){
 case 'importLocal':{
   const previous=B.previousHome;
   if(previous)confirmChange('Import saved home?', 'Copy this browser’s appliances, readings, settings and history to your private server home? The original stays in this browser.',()=>run(previous,'Home imported','overview'));
   break;
 }
 case 'planner':return showPlanner();
 case 'retry':return run();
 case 'cancel':return $('modal').close();
 case 'theme':document.documentElement.dataset.theme=B.switchTheme();themeLabel();break;
 case 'close':B.close();break;
 case 'meter':return go('meter');
 case 'preset':edit(-1);$('preset').value=shortcuts[i];$('preset').dispatchEvent(new Event('change'));break;
 case 'switch':{const prev=s;B.demo=!B.demo;await run(undefined,'','overview');if(prev===s)B.demo=!B.demo;break}
 case 'add':edit(-1);break;
 case 'edit':edit(i);break;
 case 'delete':confirmChange('Remove appliance?','Remove '+esc(s.appliances[i].name)+' from the calculation?',()=>update(n=>n.appliances.splice(i,1),'Appliance removed'));break;
 case 'apply':return update(n=>n.appliances[+$('what').value].hours=+$('hours').value,'Hours updated');
 case 'cycle':dialog('Billing cycle',field('days','Days in cycle',s.days,1,35,1)+'<p>Appliances used every day follow the new length. Other usage days are capped at that length.</p>',f=>update(n=>{
  if(n.meter&&n.meter.elapsed>+f.days)throw Error('Edit your elapsed meter days first.');
  for(const x of n.appliances)x.days=x.days===n.days?+f.days:Math.min(+f.days,x.days);n.days=+f.days
 },'Cycle updated'));break;
 case 'read':dialog('Meter readings',field('start','Previous bill reading (kWh)',s.meter?.start??'',0,1e9)+field('end','Current reading (kWh)',s.meter?.end??'',0,1e9)+field('elapsed','Days elapsed in this cycle',s.meter?.elapsed??s.days,1,s.days,1)+'<p>Saving switches the bill estimate to your meter projection.</p>',f=>update(n=>{
  if(+f.end<+f.start)throw Error('Current reading must be at least the previous reading.');
  n.meter={start:+f.start,end:+f.end,elapsed:+f.elapsed};n.source='meter'
 },'Meter saved',tab==='overview'?'overview':tab==='bill'?'bill':'meter'));break;
 case 'clearMeter':confirmChange('Remove readings?','The bill will use your appliance total.',()=>update(n=>{n.meter=null;n.source='appliances'},'Meter cleared'));break;
 case 'useMeter':if(!s.meter)return go('meter');return update(n=>n.source='meter','Using meter readings','bill');
 case 'useDevices':if(!s.appliances.length)return edit(-1,true);return update(n=>n.source='appliances','Using appliances','bill');
 case 'rates':rates();break;
 case 'choose':return update(n=>n.feeder=E.key(rows[i]),'Feeder saved').then(()=>{if(innerWidth<900)$('clock').scrollIntoView({block:'center'})});
 case 'forget':return update(n=>n.feeder='','Feeder cleared');
 case 'outage':return update(n=>{
   const last=n.outages.find(o=>o.stop===null);
   if(last)last.stop=Date.now();else n.outages.unshift({start:Date.now(),stop:null,place:result.feeder?.name||'My home'})
 },'Outage log updated');
 case 'dropLog':confirmChange('Remove this outage?','Only this record will be removed.',()=>update(n=>n.outages.splice(i,1),'Outage removed'));break;
 case 'archive':dialog('Save monthly estimate','<label>Billing month<input type="month" name="period" required value="'+month()+'"></label><p>'+money(result.bill.total)+' for '+num(result.kwh)+' kWh. Saving again replaces the snapshot for the chosen month.</p>',f=>update(n=>{
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(f.period))throw Error('Use YYYY-MM.');
  n.history=n.history.filter(h=>h.period!==f.period);
  n.history.push({period:f.period,units:result.kwh,total:result.bill.total,category:categories[result.bill.category],source:s.source});
  n.history.sort((x,y)=>y.period.localeCompare(x.period))},'Month saved','history'));break;
 case 'dropMonth':confirmChange('Remove saved month?',esc(s.history[i].period)+' will be removed.',()=>update(n=>n.history.splice(i,1),'Month removed'));break;
 case 'backup':return download('Bijli-Buddy-backup.json',JSON.stringify(s),'application/json');
 case 'restore':dialog('Restore household','<label>Backup file<input type="file" id="restore" accept=".json" required></label><p>This will replace the currently open household. Download a backup first if you want to keep your changes.</p>',async()=>{
   const file=$('restore').files[0];if(!file||file.size>180000)throw Error('Choose a backup smaller than 180 KB.');
   let next;try{next=E.normalize(JSON.parse(await file.text()),rows)}catch{throw Error('This is not a valid Bijli Buddy backup.')}
   await run(next,'Backup restored','overview')
 },'Replace household');break;
 case 'csv':return download('Bijli-Buddy-history.csv',['Month,Units,PKR,Category,Source',...s.history.map(h=>[h.period,h.units,h.total,h.category,h.source].map(v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(','))].join('\r\n'),'text/csv');
 case 'reset':confirmChange('Reset '+(B.demo?'example':'home')+'?',B.demo?'Restore the original example.':'This deletes your appliance list, readings, schedule choice, logs and saved months.',()=>run(E.initial(B.demo),'Reset complete','overview'));break;
 case 'sources':dialog('Sources & assumptions','<p>'+tariffLink+'<br>Residential A-1 rates, 12 February 2026. Non-TOU fixed charges use sanctioned kW. <a href="https://ke.com.pk/faqs/" target="_blank" rel="noopener">Fixed charge rules ↗</a></p><p>Choose the category printed on your bill. Enter tax, fuel and quarterly adjustments, credits and other charges separately. This estimate excludes automatic levies, arrears, subsidy packages and net metering.</p><p>Appliance presets are editable examples. Enter effective running hours and average power. Meter projections assume the same daily use for the rest of the cycle.</p><p>Times are from the <a href="https://ke.com.pk/wp-content/uploads/2026/10/LSM-Oct-2028.pdf" target="_blank" rel="noopener">23 October schedule ↗</a>. Local faults or revisions may change them. '+keLink+'</p>');break
 }
});
setInterval(()=>{
 if(!result||busy||$('modal').open)return;
 if($('clock'))$('clock').innerHTML=tab==='power'?clock():cutCard();
 if($('logs')&&s.outages.some(o=>o.stop===null))$('logs').innerHTML=outageLog();
},15000);

function themeLabel(){
 const mode=document.documentElement.dataset.theme==='dark'?'light':'dark';
 $('switchTheme').setAttribute('aria-label','Switch to '+mode+' mode')
}
themeLabel();
if(matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches){
 addEventListener('pointermove',ev=>document.documentElement.style.setProperty('--light',Math.round(ev.clientX/innerWidth*100)+'%'),{passive:true});
}
run().then(()=>{
 if(B.focusDevices)document.querySelector('.devices')?.scrollIntoView({block:'start'})
});
