'use strict';
const by=id=>document.getElementById(id);
const root=document.documentElement, hdr=by('header'),nav=by('nav'), reviewFrame=by('review');
window.choice='single';
let lastFocus, savedTop=0;
function sizePage(){root.style.setProperty('--small',Math.min(1,root.clientWidth/390));}
sizePage();
window.addEventListener('resize',sizePage);
function showNav(open){
 nav.classList.toggle('show',open);
 by('menu').setAttribute('aria-expanded',String(open));
 by('menu').setAttribute('aria-label',open?'Close menu':'Open menu');
}
by('menu').onclick=()=>showNav(!nav.classList.contains('show'));
document.addEventListener('click',e=>{if(!by('menu').contains(e.target))showNav(false)});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&nav.classList.contains('show')){showNav(false);by('menu').focus()}
});
by('theme').onclick=()=>{
 const light=root.dataset.theme==='light';
 root.dataset.theme=light?'dark':'light';
 by('theme').setAttribute('aria-label',light?'Switch to light mode':'Switch to dark mode');
};
let queued=false;
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
const faces=Array.from(document.querySelectorAll('.motion'));
function scrollMotion(){
 queued=false;
 const y=window.scrollY;
 hdr.classList.toggle('fixed',y>48);
 if(y<1400){
  const range=reduce.matches?0:Math.min(y,950)*.045;
  faces.forEach((el,i)=>el.style.transform='translateY(-'+range*[.35,.75,1,.75,.35][i]+'px)');
 }
}
window.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(scrollMotion)}},{passive:true});
scrollMotion();
if('IntersectionObserver' in window&&!reduce.matches){
 const appear=new IntersectionObserver(entries=>{
  for(const record of entries)if(record.isIntersecting){
    const el=record.target;
    if(el.animate&&el.getBoundingClientRect().top>0){
     el.animate([{transform:'translateY(24px)',opacity:0},{transform:'none',opacity:1}],{duration:750,easing:'cubic-bezier(.16,1,.3,1)'});
    }
    appear.unobserve(el);
  }
 },{threshold:.05});
 document.querySelectorAll('h2,.lead,.notes article,.tiles,.step,.codebox,.flow-panel,.compare,.bars').forEach(el=>appear.observe(el));
}
by('credits').onclick=()=>{
 by('creditsPanel').hidden=!by('creditsPanel').hidden;
 by('credits').setAttribute('aria-expanded',String(!by('creditsPanel').hidden));
 if(!by('creditsPanel').hidden)by('creditsPanel').scrollIntoView({block:'nearest'});
};
let copyReset;
by('copy').onclick=async()=>{
 const str=by('cli').textContent;
 let done=false;
 try{await navigator.clipboard.writeText(str);done=true;}catch(err){
  const r=document.createRange(),s=window.getSelection();
  r.selectNodeContents(by('cli'));s.removeAllRanges();s.addRange(r);
  try{done=document.execCommand('copy');}catch(_){}
  if(done)s.removeAllRanges();
 }
 by('copy').textContent=done?'Copied':'Select and copy the command';
 clearTimeout(copyReset);copyReset=setTimeout(()=>by('copy').textContent='Copy example',2400);
};
for(const btn of document.querySelectorAll('[data-launch]'))btn.onclick=()=>{
 const action=btn.dataset.launch;
 Bridge.demo=['single','usage','bill'].includes(action);Bridge.tab=['bill','power'].includes(action)?action:'overview';Bridge.focusDevices=action==='usage';
 lastFocus=btn;savedTop=scrollY;showNav(false);
 by('landing').hidden=true;reviewFrame.hidden=false;
 reviewFrame.srcdoc=new TextDecoder().decode(Uint8Array.from(atob(page64),ch=>ch.charCodeAt(0))).replace('@@THEME@@',root.dataset.theme);
 reviewFrame.focus()
};
function compare(after){
 const s=Energy.initial(true);s.appliances[4].hours=after?2:3;
 const r=Energy.evaluate(s,feeders);
 by('stationFlow').dataset.version=after?'after':'before';
 by('flowBefore').setAttribute('aria-pressed',String(!after));
 by('flowAfter').setAttribute('aria-pressed',String(after));
 by('flowResult').textContent=r.total+' kWh  ·  Rs '+r.bill.total.toLocaleString('en-US',{minimumFractionDigits:2});
 by('flowLineOne').textContent='30 days';by('flowLineTwo').textContent=r.bill.units+' units';
 by('flowRule').textContent='Rs '+r.bill.details[0].rate.toFixed(2)+' per unit + Rs '+r.bill.fixed+' fixed.';
 by('flowExcluded').textContent='Energy and fixed charges only. Add applicable taxes and adjustments in the bill view.';
}
by('flowBefore').onclick=()=>compare(false);by('flowAfter').onclick=()=>compare(true);compare(false);
by('flowToggle').onclick=()=>{
 const show=by('flowNotes').hidden;by('flowNotes').hidden=!show;
 by('flowToggle').setAttribute('aria-expanded',String(show));by('flowToggle').querySelector('span').textContent=show?'Hide details':'Show details';
};
