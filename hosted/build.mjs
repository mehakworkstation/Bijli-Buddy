import {readFileSync as read,writeFileSync as put} from 'node:fs';
const page=read('index.html','utf8').replace('<head>','<head><meta name="bijli-api" content="1">');
const engine=read('energy.js','utf8').split("if(typeof module")[0];
const icons=Object.fromEntries(['favicon.svg','favicon.ico','apple-touch-icon.png'].map(name=>
 ['/'+name,read(name).toString('base64')]));
put('hosted/index.mjs',engine+'\nconst icons='+JSON.stringify(icons)+';'+'\nconst rows='+read('data/feeders.json','utf8')+';\nconst page='+JSON.stringify(page)+';\n'+read('hosted/handler.js','utf8'));
