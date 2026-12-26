import {readFileSync as read,writeFileSync as put} from 'node:fs';
const page=read('index.html','utf8').replace('<head>','<head><meta name="bijli-api" content="1">');
const engine=read('energy.js','utf8').split("if(typeof module")[0];
put('hosted/index.mjs',engine+'\nconst rows='+read('data/feeders.json','utf8')+';\nconst page='+JSON.stringify(page)+';\n'+read('hosted/handler.js','utf8'));
