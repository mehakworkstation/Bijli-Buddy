const apiMode=document.querySelector('meta[name=bijli-api]')?.content;
const web=!!apiMode;
let sample=Energy.initial(true),ram=null,rev=0,storeOK=true;
const localKey='bijli-v1';
try{localStorage.setItem('bijli-test','ok');localStorage.removeItem('bijli-test');
 const old=localStorage.getItem('bijli-theme');if(old)root.dataset.theme=old;
}catch{storeOK=false}
function syncTheme(){
 by('theme').setAttribute('aria-label','Switch to '+(root.dataset.theme==='dark'?'light':'dark')+' mode');
 if(storeOK)localStorage.setItem('bijli-theme',root.dataset.theme);
}
syncTheme();new MutationObserver(syncTheme).observe(root,{attributes:true,attributeFilter:['data-theme']});
window.Bridge={
 Energy,feeders,web,storeOK,
 get previousHome(){
  if(apiMode!=='vercel'||this.demo||rev!==0||!storeOK)return null;
  try{return JSON.parse(localStorage.getItem(localKey))?.state||null}catch{return null}
 },
 async get(state){
  const demo=this.demo;
  if(!web){
    if(demo){const r=Energy.evaluate(state||sample,feeders);sample=r.state;return r}
    const old=storeOK?JSON.parse(localStorage.getItem(localKey)||'null'):ram;
    if(state&&rev!==(old?.revision||0))throw Error('This home changed in another tab. Reload before saving.');
    const r=Energy.evaluate(state||old?.state||Energy.initial(),feeders);
    const next={revision:(old?.revision||0)+(state?1:0),state:r.state};
    if(state){if(storeOK)localStorage.setItem(localKey,JSON.stringify(next));else ram=next}
    rev=next.revision;return r;
  }
  const method=demo?'POST':state?'PUT':'GET';
  const resp=await fetch(demo?'/api/analyze':'/api/home',{method,headers:{'Content-Type':'application/json','X-Bijli':'1'},
    body:method==='GET'?undefined:JSON.stringify({state:state||sample,revision:rev})});
  if(!resp.headers.get('content-type')?.includes('application/json'))throw Error('The server did not respond. Reload and try again.');
  const r=await resp.json();if(!resp.ok)throw Error(r.error);
  if(demo)sample=r.state;else rev=r.revision;
  return r
 },
 switchTheme(){by('theme').click();return root.dataset.theme},
 close(){reviewFrame.hidden=true;reviewFrame.removeAttribute('srcdoc');by('landing').hidden=false;
   window.scrollTo({top:savedTop,behavior:'instant'});lastFocus?.focus({preventScroll:true});scrollMotion()}
};
