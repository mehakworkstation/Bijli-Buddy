const test=require('node:test'),a=require('node:assert/strict');
const {create}=require('../server'),E=require('../energy');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
async function launch(file=':memory:'){
 const server=create(file);await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 return {stop:()=>new Promise(ok=>server.close(ok)),call:(route='/api/home',method='GET',cookie='',body,extra={})=>fetch('http://127.0.0.1:'+server.address().port+route,{
 method,headers:{cookie,'X-Bijli':'1','Content-Type':'application/json',...extra},body:typeof body==='string'?body:JSON.stringify(body)})};
}
async function session(srv){
 const r=await srv.call(),cookie=r.headers.get('set-cookie');a.match(cookie,/HttpOnly; SameSite=Strict/);
 const body=await r.json();a.equal(body.revision,0);a.equal(body.bill,null);return cookie.split(';')[0]
}
test('HTML selects API mode, health reports the real directory, only known routes are served',async t=>{
 const s=await launch();t.after(s.stop);
 a.match(await (await s.call('/')).text(),/meta name="bijli-api"/);
 a.deepEqual(await (await s.call('/api/health')).json(),{ok:true,feeders:651});
 a.equal((await s.call('/server.js')).status,404)
});
test('Logo icons are served without creating a household',async t=>{
 const s=await launch();t.after(s.stop);
 const html=await (await s.call('/')).text();
 for(const [file,type] of [['favicon.svg','image/svg+xml'],['favicon.ico','image/x-icon'],['apple-touch-icon.png','image/png']]){
   a.ok(html.includes('href="'+file+'"'));
   const res=await s.call('/'+file);
   a.equal(res.status,200);a.equal(res.headers.get('content-type'),type);
   a.equal(res.headers.get('set-cookie'),null);
   a.deepEqual(Buffer.from(await res.arrayBuffer()),fs.readFileSync(path.join(__dirname,'..',file)));
 }
});
test('Example analysis is stateless and isolated from the saved database',async t=>{
 const s=await launch();t.after(s.stop);const cookie=await session(s);
 const result=await (await s.call('/api/analyze','POST',cookie,{state:E.initial(true)})).json();
 a.equal(result.bill.total,8511.6);
 a.equal((await (await s.call('/api/home','GET',cookie)).json()).bill,null)
});
test('Separate browser homes, stale writes refused, state survives SQLite restart',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bijli-')),file=path.join(dir,'test.sqlite');
 let s=await launch(file);t.after(async()=>{await s.stop();fs.rmSync(dir,{recursive:true,force:true})});
 const one=await session(s),two=await session(s);a.notEqual(one,two);
 const body={revision:0,state:E.initial(true)};body.state.outages=[{place:'Home',start:Date.now(),stop:null}];
 const r=await s.call('/api/home','PUT',one,body);a.equal((await r.json()).revision,1);
 a.equal((await s.call('/api/home','PUT',one,{revision:0,state:E.initial()})).status,409);
 a.equal((await (await s.call('/api/home','GET',two)).json()).bill,null);
 await s.stop();s=await launch(file);
 a.deepEqual((await (await s.call('/api/home','GET',one)).json()).state,body.state)
});
test('Invalid requests rejected without altering stored data',async t=>{
 const s=await launch();t.after(s.stop);const id=await session(s);
 const put=(body,extra)=>s.call('/api/home','PUT',id,body,extra);
 a.equal((await put('broken')).status,400);a.equal((await put({revision:0,state:{}})).status,400);
 a.equal((await put('',{'content-type':'text/plain'})).status,415);
 a.equal((await put({}, {'sec-fetch-site':'cross-site'})).status,403);
 a.equal((await put('x'.repeat(181000))).status,413);
 a.equal((await (await s.call('/api/home','GET',id)).json()).revision,0)
});
test('Planner API validates, persists and recalculates targets instead of trusting a client result',async t=>{
 const s=await launch();t.after(s.stop);
 const cookie=await session(s),state=E.initial(true);state.planner={budget:6500,limit:200};
 const put=(data,revision)=>s.call('/api/home','PUT',cookie,{state:data,revision});
 const r=await put({...state,plan:{cap:999}},0);a.equal(r.status,200);a.equal((await r.json()).plan.cap,200);
 const result=await (await s.call('/api/home','GET',cookie)).json();a.equal(result.plan.saving,2129.6);
 a.deepEqual(result.state.planner,state.planner);
 a.equal((await put({...state,planner:{budget:-1,limit:200}},1)).status,400);
 state.appliances[4].flexible=false;const saved=await (await put(state,1)).json();a.ok(!saved.plan.steps.some(step=>step.index===4));
 const preview=await (await s.call('/api/analyze','POST',cookie,{state:{...state,planner:{budget:100,limit:null}}})).json();
 a.equal(preview.plan.status,'fixed');a.equal((await (await s.call('/api/home','GET',cookie)).json()).plan.cap,200)
});
