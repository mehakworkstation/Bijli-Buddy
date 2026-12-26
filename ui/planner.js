// The preview is local. Saving runs the same engine via the household API.
let undoPlan=null;
function planButton(){
 const p=result.plan;
 let alert='';
 if(p.ceiling.error==='fixed')alert='Below fixed cost';
 else if(p.ceiling.error)alert='Review tariff';
 else if(p.delta>0)alert=money(p.delta)+' over';
 else if(p.progress!==null&&p.progress<0)alert=num(-p.progress)+' units over';
 else if(p.cap!==null&&result.bill)alert=p.progress<=5?num(p.progress)+' units to limit':'On track';
 else if(result.bill&&p.boundary&&Math.abs(result.kwh-p.boundary)<=5)alert='Near '+p.boundary+' units';
 return '<div class="planAccess">'+button('planner','Budget planner','link')+(alert?'<small>'+alert+'</small>':'')+'</div>'
}
function planReport(r){
 const p=r.plan,b=r.bill;
 const cost=b?money(b.total):'No usage yet';
 const difference=p.delta===null?'':p.delta>0?money(p.delta)+' over budget':p.delta===0?'At budget':money(-p.delta)+' under budget';
 const headline=group('<div><small>Month forecast</small><strong>'+cost+'</strong></div>',
   '<div class="planRight"><small>'+(p.meter?'Meter projection':'Appliance estimate')+'</small><strong>'+(b?num(r.kwh)+' kWh':'—')+'</strong></div>');
 let budgetText='';
 if(p.ceiling.error==='fixed')budgetText='Even at zero units, the model includes '+money(p.ceiling.base)+' in fixed costs and adjustments. The budget is too low.';
 else if(p.status==='credit'||p.ceiling.error==='credit')budgetText='The credit per unit is too large for a reliable budget limit. Check your tariff settings.';
 else if(p.ceiling.units!==null)budgetText=money(p.budget)+' covers up to <b>'+num(p.ceiling.units)+' whole units</b> at your current rates.';
 let slabText='';
 if(!p.bands.length)slabText='Time of use has peak and off-peak rates. There are no unit slabs to protect.';
 else if(p.boundary!==null){
  const n=p.boundary;
  const label=p.limit?'Selected slab':'Nearest slab';
  slabText=label+' · Going from '+num(n)+' to '+num(n+1)+' billed units '+(p.jump>=0?'adds '+money(p.jump):'changes the bill by '+money(p.jump))+'.';
  if(b){
   const gap=E.round(n-r.kwh);
   slabText+=' '+(gap<0?'Forecast is '+num(-gap)+' units above '+n+'.':gap===0?'You are right at the limit.':num(gap)+' units of headroom.');
  }
 }else slabText='Select a slab to see the cost of crossing it.';
 if(r.state.planner.limit!==null&&!p.limit)slabText+=' Previous target paused for this tariff.';
 const limitText=p.cap===null?'':group('<div><small>'+(p.meter?'Units left':'Cycle limit')+'</small><b>'+num(p.left)+' kWh</b></div>',
   '<div><small>'+(p.meter?'Days left':'Days in cycle')+'</small><b>'+p.remaining+'</b></div>')+(p.perDay!==null?'<p class="daily">Aim for <b>'+num(p.perDay)+' kWh/day</b> or less.</p>':'');
 const ratio=b&&p.cap!==null?(p.cap?Math.min(100,r.kwh*100/p.cap):r.kwh?100:0):null;
 const summary='<div class="planTotals">'+headline+(ratio===null?'':'<div class="track"><i style="width:'+ratio+'%"></i></div>')+
 (difference?'<p class="difference">'+difference+'</p>':'')+
 (budgetText?'<p>'+budgetText+'</p>':'')+
 (p.meter?'<p>'+num(p.spent)+' units recorded in '+r.state.meter.elapsed+' days.</p>':'')+
 (limitText?'<div class="allowance">'+limitText+'</div>':'')+'</div>';
 let caption={
  empty:'Enter meter readings or add appliances to get a forecast.',
  past:'The meter has already passed the target. Future reductions cannot undo recorded usage.',
  closed:'This meter cycle is complete. No days remain for a change.',
  reachable:'These changes would meet your target.',
  partial:'The available changes fall short by '+num(p.shortfall??0)+' kWh.',
  onTrack:'You are within your target. Further savings are optional.',
  suggestion:'Set a target above or try this optional reduction.'
 }[p.status]||'Review the budget and tariff before changing appliance hours.';
 let actions='';
 if(p.steps.length){
  if(p.cap!==null&&p.after<=p.cap&&p.cap-p.after<3){
   const margin=E.round(p.cap-p.after);
   caption+=' Only '+num(margin)+' kWh of headroom. Leave extra room for changes in actual use.';
  }
  actions=p.steps.map(step=>{
   const a=r.state.appliances[step.index];
   return '<div class="planStep"><b>'+esc(a.name)+(a.qty>1?' × '+a.qty:'')+'</b><strong>'+step.minutes+' min less per day</strong>'+
    '<small>'+num(a.hours)+' → '+num(step.hours)+' h each · '+step.days+' days · '+num(step.units)+' kWh saved</small></div>'
  }).join('');
  actions+='<div class="afterPlan"><small>After changes · '+num(p.after)+' kWh</small><strong>'+money(p.afterBill)+'</strong><b>Estimated saving '+money(p.saving)+'</b>'+
   (p.status==='partial'&&p.budget!==null&&p.afterBill>p.budget?'<small>Still '+money(E.round(p.afterBill-p.budget))+' over budget</small>':'')+'</div>';
  if(p.meter)actions+='<p>Follow this plan on the remaining days. Your forecast will change when you enter a new reading.</p>';
  else actions+=button('applyPlan','Apply suggested hours','blue');
 }else if(b&&['partial','suggestion','onTrack'].includes(p.status)){
  actions='<p>'+(r.state.appliances.length?'No further whole-minute changes fit your current settings.':'Add your appliances to get a schedule tailored to your home.')+'</p>';
 }
 return '<div class="planCompare"><div>'+summary+'<p class="slabLine">'+slabText+'</p></div><div class="suggest"><h3>Appliance recommendations</h3><p>'+caption+'</p>'+actions+'</div></div>'
}
function showPlanner(){
 const p=result.plan;
 const locks=s.appliances.map((a,i)=>{
  const pol=E.devicePolicy(a);
  return '<label class="flexOption"><input type="checkbox" name="flex'+i+'" '+(pol.allow?'checked ':'')+(pol.essential?'disabled':'')+'><span>'+esc(a.name)+' · '+num(a.hours)+' h'+(pol.essential?' · protected':'')+'</span></label>'
 }).join('');
 const slab='<label>Slab protection<select id="slabGoal" name="limit" '+(!p.bands.length?'disabled':'')+'><option value="">'+(p.bands.length?'No slab limit':'No slabs')+'</option>'+
   p.bands.map(n=>'<option value="'+n+'" '+(n===p.limit?'selected':'')+'>'+num(n)+' units</option>').join('')+'</select></label>';
 const controls='<div class="planFields"><label>Monthly budget (Rs)<input type="number" id="budgetGoal" min="0" max="1000000000" step="0.01" inputmode="decimal" name="budget" placeholder="Optional" value="'+(p.budget??'')+'"></label>'+slab+'</div>';
 const manage='<details id="devicePrefs"><summary>Which appliances can change?</summary><p>Tick only devices you can safely run for less time. Essential devices stay protected.</p>'+locks+'</details>';
 const prior=undoPlan?.state===s?button('undoPlan','Undo last change','link'):'';
 dialog('Budget planner',controls+
   '<small class="hint">The tighter limit applies. Leave both blank to clear your targets.</small>'+
   (locks?manage:'')+'<div id="planPreview" aria-live="polite"></div>'+prior+
   '<details><summary>How estimates work</summary><p>Uses the rates, tax and credits in Bill. Cost uses rounded units. The daily allowance rounds down to two decimals. Targets apply each cycle until changed.</p><p>We rank enabled devices by units saved for each minute removed per active day. Each run keeps at least one third of current hours. Apply only changes that suit your household. Applying more suggestions can reduce hours further. Without a reduction target, we try up to one hour less. A meter plan uses only the remaining days and assumes past usage continues. For devices used on some days, we count only days guaranteed to remain.</p></details>',
   ()=>commitPlan(false),'Save plan');
 $('modal').scrollTop=0;
 function readPlan(){
  const budget=$('budgetGoal'),limit=$('slabGoal');
  if(!budget.checkValidity())throw Error('Enter a nonnegative budget with at most two decimal places.');
  const next=structuredClone(s);
  next.planner={budget:budget.value===''?null:budget.valueAsNumber,limit:limit.value?Number(limit.value):null};
  next.appliances.forEach((a,i)=>{
   const box=$('editor').elements.namedItem('flex'+i);
   if(!box.disabled&&box.checked!==E.devicePolicy(a).allow)a.flexible=box.checked;
  });
  return E.evaluate(next,rows)
 }
 function refresh(){
  $('issue').textContent='';
  try{
   const r=readPlan();$('planPreview').innerHTML=planReport(r);$('save').disabled=false;
  }catch(e){$('planPreview').textContent=e.message;$('save').disabled=true}
 }
 async function commitPlan(apply){
  const draft=readPlan(),next=draft.state,prior=s;
  if(apply){
   if(draft.plan.meter||!draft.plan.steps.length)throw Error('No applicable hour changes.');
   for(const step of draft.plan.steps)next.appliances[step.index].hours=step.hours;
   const check=E.evaluate(next,rows);
   if(check.bill.total!==draft.plan.afterBill)throw Error('Usage changed. Reopen the planner to refresh the estimate.');
  }
  await run(next,apply?'Suggested hours applied':next.planner.budget===null&&next.planner.limit===null?'Preferences saved':'Plan saved');
  if(s!==prior&&apply)undoPlan={state:s,hours:prior.appliances.map(a=>a.hours)}
 }
 $('fields').oninput=refresh;
 $('fields').onclick=async e=>{
  const action=e.target.closest('button')?.dataset.act;
  if(busy)return;
  try{
   if(action==='applyPlan')await commitPlan(true);
   if(action==='undoPlan'&&undoPlan?.state===s)await update(n=>n.appliances.forEach((a,i)=>a.hours=undoPlan.hours[i]),'Previous hours restored')
  }catch(err){$('issue').textContent=err.message}
 };
 refresh()
}
