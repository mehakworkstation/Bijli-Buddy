// Only exercise a fresh synthetic household, never a visitor's session.
import assert from 'node:assert/strict';
import {del} from '@vercel/blob';
import {createHash} from 'node:crypto';
import home from '../api/home.mjs';
import analyze from '../api/analyze.mjs';
import health from '../api/health.mjs';
import Energy from '../energy.js';

async function check(){
  const origin='https://bijli.invalid';
  let cookie='';
  function request(path,body){
    const method=body?(path==='analyze'?'POST':'PUT'):'GET';
    return new Request(origin+'/api/'+path,{method,
      headers:{cookie,'X-Bijli':'1','Content-Type':'application/json'},
      body:JSON.stringify(body)});
  }
  assert.equal((await health.fetch(request('health'))).status,200,'Connect a private Blob store to the project');
  const initial=await home.fetch(request('home'));
  assert.equal((await initial.json()).revision,0);
  cookie=initial.headers.get('set-cookie').split(';')[0];
  const id=cookie.split('=')[1];
  assert.ok(/^[a-f0-9]{48}$/.test(id));
  const key='homes/'+createHash('sha256').update(id).digest('hex')+'.json';
  const state=Energy.initial(true);
  const preview=await analyze.fetch(request('analyze',{state}));
  assert.equal((await preview.json()).bill.total,8511.6);
  const first=await home.fetch(request('home',{revision:0,state}));
  assert.equal(first.status,200,'Writing a new private home failed');
  try{
    state.planner.budget=6500;
    const update=await home.fetch(request('home',{revision:1,state}));
    assert.equal(update.status,200,'Conditional save failed');
    const saved=await (await home.fetch(request('home'))).json();
    assert.equal(saved.revision,2);
    assert.equal(saved.state.planner.budget,6500);
    assert.equal((await home.fetch(request('home',{revision:1,state}))).status,409);
  }finally{await del(key)}
  console.log('Verified analysis, private storage, updates, reload and stale-write rejection.');
}
if(process.env.VERCEL==='1')await check();
