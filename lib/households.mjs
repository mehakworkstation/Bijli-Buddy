import {randomBytes, createHash} from 'node:crypto';
import Energy from '../energy.js';
import feeders from '../data/feeders.json' with {type:'json'};

const maxBytes=180000;
const cookieName='__Host-bijli';
const homeKey=id=>'homes/'+createHash('sha256').update(id).digest('hex')+'.json';

function reply(data,status=200,extra={}){
  return Response.json(data,{status,headers:{
    'Cache-Control':'private, no-store, max-age=0',
    'X-Content-Type-Options':'nosniff', 'Vary':'Cookie',...extra
  }});
}
const error=(message,status)=>reply({error:message},status);
const conflict=()=>error('Your saved home changed in another tab. Reload before saving.',409);
async function parseState(req){
  if(req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')
    return error('Send JSON.',415);
  if(Number(req.headers.get('content-length'))>maxBytes)return error('Request too large.',413);
  if(!req.body)return error('Send a household.',400);
  const chunks=[];
  let length=0;
  for await(const chunk of req.body){
    length+=chunk.byteLength;
    if(length>maxBytes)return error('Request too large.',413);
    chunks.push(chunk);
  }
  try{
    const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return {result:Energy.evaluate(body?.state,feeders),revision:body?.revision};
  }catch(err){
    return error(err instanceof SyntaxError||err instanceof TypeError?'Invalid household data.':err.message,400);
  }
}
function sameSite(req){
  const site=req.headers.get('sec-fetch-site');
  return (!site||site==='same-origin'||site==='none')&&req.headers.get('x-bijli')==='1';
}
export async function analyze(req){
  if(req.method!=='POST')return error('Use POST.',405);
  if(!sameSite(req))return error('Open the app on the same site.',403);
  const parsed=await parseState(req);
  return parsed instanceof Response?parsed:reply(parsed.result);
}
export function homeHandler(store){
  return async req=>{
    if(!['GET','PUT'].includes(req.method))return error('Use GET or PUT.',405);
    if(!sameSite(req))return error('Open the app on the same site.',403);
    const id=(req.headers.get('cookie')||'').split(/;\s*/).find(c=>c.startsWith(cookieName+'='))?.slice(cookieName.length+1);
    const hasId=/^[a-f0-9]{48}$/.test(id||'');
    if(!hasId&&req.method==='PUT')return error('Allow cookies and reload before saving.',409);
    const parsed=req.method==='PUT'?await parseState(req):null;
    if(parsed instanceof Response)return parsed;
    try{
      const session=hasId?id:randomBytes(24).toString('hex');
      const key=homeKey(session);
      const record=hasId?await store.read(key):null;
      const revision=record?.revision??0;
      if(!parsed){
        // Visits are free of database writes. Only saved homes get a record.
        const headers=hasId?{}:{'Set-Cookie':cookieName+'='+session+'; Max-Age=31536000; HttpOnly; Secure; SameSite=Strict; Path=/'};
        return reply({...Energy.evaluate(record?record.state:Energy.initial(),feeders),revision},200,headers);
      }
      if(parsed.revision!==revision)return conflict();
      const next={revision:revision+1,state:parsed.result.state};
      if(!await store.write(key,next,record?.etag))return conflict();
      return reply({...parsed.result,revision:next.revision});
    }catch(err){
      console.error('Household storage unavailable',err.name);
      return error('Could not reach saved homes. Reload and check the latest version before trying again.',503);
    }
  };
}
export function health(req){
  if(req.method!=='GET')return error('Use GET.',405);
  const configured=!!(process.env.BLOB_STORE_ID||process.env.BLOB_READ_WRITE_TOKEN);
  return reply({ok:configured,feeders:feeders.length,storageConfigured:configured},configured?200:503);
}
