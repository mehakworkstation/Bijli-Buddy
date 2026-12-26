'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {randomBytes}=require('node:crypto');
const Energy=require('./energy.js'),rows=require('./data/feeders.json');
function create(file){
 const db=new DatabaseSync(file);
 db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS homes (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL)');
 const find=db.prepare('SELECT data, revision FROM homes WHERE id=?');
 const save=db.prepare('UPDATE homes SET revision=revision+1,data=? WHERE id=? AND revision=?');
 const add=db.prepare('INSERT INTO homes VALUES(?,0,?)');
 const page=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').replace('<head>', '<head><meta name="bijli-api" content="1">');
 const icons=new Map(['favicon.svg','favicon.ico','apple-touch-icon.png'].map(name=>
   ['/'+name,fs.readFileSync(path.join(__dirname,name))]));
 const server=http.createServer(async(req,res)=>{
  const send=(status,data)=>{
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify(data));
  };
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','SAMEORIGIN');
  try{
   const route=req.url.split('?')[0];
   if(req.method==='GET'&&['/','/index.html'].includes(route)){
     res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(page);
   }
   if(req.method==='GET'&&icons.has(route)){
     const type=route.endsWith('.svg')?'image/svg+xml':route.endsWith('.ico')?'image/x-icon':'image/png';
     res.writeHead(200,{'Content-Type':type});return res.end(icons.get(route));
   }
   if(route==='/api/health'&&req.method==='GET')return send(200,{ok:true,feeders:rows.length});
   if(route!=='/api/home'&&route!=='/api/analyze')return send(404,{error:'Unknown endpoint.'});
   if(req.headers['sec-fetch-site']==='cross-site'||req.headers['x-bijli']!=='1')return send(403,{error:'Open the app on the same server.'});
   let id=(req.headers.cookie||'').match(/(?:^|; *)bijli=([a-f0-9]{48})(?:;|$)/)?.[1];
   if(req.method==='GET'&&route==='/api/home'){
     let rec=id&&find.get(id);
     if(!rec){
       id=randomBytes(24).toString('hex');add.run(id,JSON.stringify(Energy.initial()));
       res.setHeader('Set-Cookie','bijli='+id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000'+(req.headers['x-forwarded-proto']==='https'?'; Secure':''));
       rec=find.get(id);
     }
     return send(200,{...Energy.evaluate(JSON.parse(rec.data),rows),revision:rec.revision});
   }
   if(req.method!==(route==='/api/analyze'?'POST':'PUT'))return send(405,{error:'Unsupported method.'});
   if(req.headers['content-type']?.split(';')[0]!=='application/json')return send(415,{error:'Send a JSON household.'});
   const chunks=[];let count=0;
   for await(const chunk of req){count+=chunk.length;if(count>180000)return send(413,{error:'Household is too large.'});chunks.push(chunk)}
   let body,result;
   try{
    body=JSON.parse(Buffer.concat(chunks).toString());result=Energy.evaluate(body.state,rows);
   }catch(e){return send(400,{error:e instanceof TypeError||e instanceof SyntaxError?'Invalid home data.':e.message})}
   if(route==='/api/analyze')return send(200,result);
   if(!id||!Number.isSafeInteger(body.revision)||save.run(JSON.stringify(result.state),id,body.revision).changes!==1)
     return send(409,{error:'Your saved home changed in another tab. Reload to get the latest version.'});
   return send(200,{...result,revision:body.revision+1});
  }catch(e){console.error(e);if(!res.headersSent)send(500,{error:'Storage unavailable. Nothing was saved.'});else res.end()}
 });
 server.on('close',()=>db.close());return server;
}
module.exports={create};
if(require.main===module){
 const dir=process.env.BIJLI_DATA||path.join(require('node:os').homedir(),'.bijli-buddy');
 fs.mkdirSync(dir,{recursive:true});
 const port=Number(process.env.PORT||4177),host=process.env.BIJLI_HOST||'127.0.0.1';
 const srv=create(path.join(dir,'homes.sqlite'));
 srv.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port in use. Close the other server window first.':e.message);process.exitCode=1});
 srv.listen(port,host,()=>{
   const url='http://127.0.0.1:'+srv.address().port;
   console.log('Bijli Buddy is running at '+url+'\nKeep this window open. Press Ctrl+C to stop.');
   if(process.argv.includes('--open')&&process.platform==='win32')require('node:child_process').spawn('explorer.exe',[url],{stdio:'ignore'}).on('error',()=>console.log('Open the address above.'));
 });
}
