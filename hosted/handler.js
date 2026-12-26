export default {
 async fetch(req,env){
  const headers=new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'SAMEORIGIN'});
  const json=(data,status=200)=>Response.json(data,{status,headers});
  const error=(error,status)=>json({error},status);
  const path=new URL(req.url).pathname;
  if((path==='/'||path==='/index.html')&&req.method==='GET'){
    headers.set('Content-Type','text/html; charset=utf-8');return new Response(page,{headers})
  }
  if(req.method==='GET'&&Object.hasOwn(icons,path)){
    headers.set('Content-Type',path.endsWith('.svg')?'image/svg+xml':path.endsWith('.ico')?'image/x-icon':'image/png');
    return new Response(Uint8Array.from(atob(icons[path]),c=>c.charCodeAt(0)),{headers});
  }
  if(path==='/api/health'&&req.method==='GET')return json({ok:true,feeders:rows.length});
  if(!['/api/home','/api/analyze'].includes(path))return error('Unknown endpoint.',404);
  if(req.headers.get('x-bijli')!=='1'||req.headers.get('sec-fetch-site')==='cross-site')return error('Open the app on the same server.',403);
  let id=(req.headers.get('cookie')||'').match(/(?:^|; *)__Host-bijli=([a-f0-9]{48})(?:;|$)/)?.[1];
  try{
   if(path==='/api/home'&&req.method==='GET'){
    const rec=id&&await env.DB.prepare('SELECT revision,data FROM homes WHERE id=?').bind(id).first();
    if(rec)return json({...Energy.evaluate(JSON.parse(rec.data),rows),revision:rec.revision});
    id=Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
    const state=Energy.initial();
    await env.DB.prepare('INSERT INTO homes VALUES(?,0,?)').bind(id,JSON.stringify(state)).run();
    headers.set('Set-Cookie','__Host-bijli='+id+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=31536000');
    return json({...Energy.evaluate(state,rows),revision:0});
   }
   if(req.method!==(path==='/api/analyze'?'POST':'PUT'))return error('Unsupported method.',405);
   if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return error('Send a JSON household.',415);
   if(+req.headers.get('content-length')>180000)return error('Household is too large.',413);
   let body,result;
   try{
    const reader=req.body.getReader(),decoder=new TextDecoder();let buffer='',len=0;
    for(;;){
     const {done,value}=await reader.read();if(done)break;
     len+=value.length;if(len>180000)return error('Household is too large.',413);
     buffer+=decoder.decode(value,{stream:true})
    }
    body=JSON.parse(buffer+decoder.decode());result=Energy.evaluate(body.state,rows);
   }catch(e){return error(e instanceof TypeError||e instanceof SyntaxError?'Invalid home data.':e.message,400)}
   if(path==='/api/analyze')return json(result);
   const write=id&&Number.isSafeInteger(body.revision)&&await env.DB.prepare('UPDATE homes SET data=?,revision=revision+1 WHERE id=? AND revision=?')
     .bind(JSON.stringify(result.state),id,body.revision).run();
   if(!write||write.meta.changes!==1)return error('The home changed. Reload to get the latest version.',409);
   return json({...result,revision:body.revision+1})
  }catch{return error('Storage unavailable. Please retry.',500)}
 }
};
