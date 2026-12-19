import {chromium} from 'playwright';
const [url,out,w,h]=process.argv.slice(2);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:+(w||1080),height:+(h||960)}});
p.on('pageerror',e=>console.log('PE',e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.type(),m.text().slice(0,300))});
await p.goto('http://localhost:8123/'+url);await p.waitForFunction('window.DONE',null,{timeout:600000});
console.log(JSON.stringify(await p.evaluate('window.INFO')));
await p.screenshot({path:out});await b.close();
