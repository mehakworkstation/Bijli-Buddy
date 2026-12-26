const fs=require('node:fs');
process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8'),ui=f=>read('ui/'+f),enc=f=>fs.readFileSync(f).toString('base64');
const fonts=['dm-sans-400','dm-sans-700','dm-mono-400'].map(f=>
 '@font-face{font-family:'+f.slice(0,-4)+';font-weight:'+f.slice(-3)+';src:url(data:font/woff;base64,'+enc('ui/fonts/'+f+'.woff')+') format("woff");font-display:swap}').join('');
const page=(template,css,js)=>ui(template).replace('@@STYLES@@',()=>fonts+css).replace('@@SCRIPTS@@',()=>js);
const app=page('home.html',ui('base.css')+ui('home.css')+ui('desk.css')+ui('planner.css'),ui('planner.js')+'\n'+ui('home.js')).replace('@@LOGO@@',ui('logo.svg'))
 .replace('@@ICON@@',Buffer.from(ui('logo.svg').replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" color="#c44211" ')).toString('base64'))
 .replace('@@CITY@@',()=>ui('city.svg').trim().split('\n').join(''));
const js=read('energy.js')+'\nconst feeders='+read('data/feeders.json').replaceAll('<','\\u003c')+';\nconst page64="'+Buffer.from(app).toString('base64')+'";\n'+ui('landing.js')+'\n'+ui('store.js')+'\n'+ui('glass.js');
const html=page('landing.html',ui('landing.css'),js).replace('@@SKYLINE@@',()=>ui('city.svg')).replace('</body>',()=>'<script type="text/plain" id="licenses">'+read('NOTICES.txt')+'</script></body>');
fs.writeFileSync('index.html',html);
