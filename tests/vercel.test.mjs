import test from 'node:test';
import assert from 'node:assert/strict';
import {BlobPreconditionFailedError} from '@vercel/blob';
import {privateHomes} from '../lib/blob-store.mjs';
import {homeHandler,analyze} from '../lib/households.mjs';
import E from '../energy.js';

function mockBlobs(){
  const files=new Map();
  let version=0;
  return {files,
    async get(key,opts){
      assert.deepEqual(opts,{access:'private',useCache:false});
      const item=files.get(key);
      return item?{blob:{etag:item.etag},stream:new Response(item.json).body}:null;
    },
    async put(key,json,opts){
      assert.match(key,/^homes\/[0-9a-f]{64}\.json$/);
      assert.equal(opts.access,'private');
      assert.equal(opts.addRandomSuffix,false);
      if(opts.ifMatch){
        if(files.get(key)?.etag!==opts.ifMatch)throw new BlobPreconditionFailedError();
      }else{
        assert.equal(opts.allowOverwrite,false);
        if(files.has(key))throw Error('Already exists');
      }
      files.set(key,{etag:String(++version),json});
    }
  };
}
function req(cookie='',body,method=body?'PUT':'GET',headers={}){
  return new Request('https://bijli.invalid/api/home',{method,
    headers:{cookie,'Content-Type':'application/json','X-Bijli':'1',...headers},
    body:typeof body==='string'?body:JSON.stringify(body)});
}
async function start(home){
  const r=await home(req());
  assert.equal(r.status,200);
  assert.equal((await r.json()).revision,0);
  assert.match(r.headers.get('cache-control'),/no-store/);
  const cookie=r.headers.get('set-cookie');
  assert.match(cookie,/^__Host-bijli=[a-f0-9]{48}; .*HttpOnly; Secure; SameSite=Strict; Path=\/$/);
  return cookie.split(';')[0];
}
test('A saved home survives function restarts and stays separate from demo and other visitors',async()=>{
  const db=mockBlobs(),home=homeHandler(privateHomes(db));
  const a=await start(home),b=await start(home);
  assert.notEqual(a,b);
  const state=E.initial(true);
  state.planner={budget:6500,limit:200};
  assert.equal((await (await analyze(req(a,{state},'POST'))).json()).bill.total,8511.6);
  assert.equal(db.files.size,0);
  const save=await home(req(a,{state,revision:0,bill:{total:0}}));
  assert.equal((await save.json()).bill.total,8511.6);
  const fresh=homeHandler(privateHomes(db));
  const restored=await (await fresh(req(a))).json();
  assert.equal(restored.revision,1);
  assert.equal(restored.state.feeder,state.feeder);
  assert.deepEqual(restored.state.planner,state.planner);
  assert.equal((await (await fresh(req(b))).json()).bill,null);
  assert.equal(db.files.size,1);
});
test('Simultaneous creates and updates cannot overwrite one another',async()=>{
  const home=homeHandler(privateHomes(mockBlobs()));
  const id=await start(home);
  for(const revision of [0,1]){
    const results=await Promise.all([20,25].map(days=>home(req(id,{revision,state:{...E.initial(),days}}))));
    assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
    assert.equal((await home(req(id,{revision,state:E.initial()}))).status,409);
  }
  assert.equal((await (await home(req(id))).json()).revision,2);
});
test('Cookies, origin, request size and household input are checked before writing',async()=>{
  const db=mockBlobs(),home=homeHandler(privateHomes(db)),a=await start(home);
  const payload={state:E.initial(),revision:0};
  assert.equal((await home(req('',payload))).status,409);
  assert.equal((await home(req(a,payload,'PUT',{'sec-fetch-site':'cross-site'}))).status,403);
  assert.equal((await home(req(a,payload,'PUT',{'x-bijli':''}))).status,403);
  assert.equal((await home(req(a,payload,'PUT',{'content-type':'text/plain'}))).status,415);
  assert.equal((await home(req(a,'{'))).status,400);
  assert.equal((await home(req(a,'x'.repeat(180001)))).status,413);
  assert.equal((await home(req(a,{state:{...E.initial(),days:-1},revision:0}))).status,400);
  assert.equal((await analyze(req(a))).status,405);
  assert.equal(db.files.size,0);
});
