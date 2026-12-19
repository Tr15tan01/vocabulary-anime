import {chromium} from 'playwright';
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:540,height:960}});
p.on('pageerror',e=>console.log('PE',e.message));p.on('console',m=>{if(m.type()==='error')console.log('ERR',m.text().slice(0,200))});
const [qs,out]=process.argv.slice(2);
await p.goto(`http://localhost:8123/tools/rbtest.html?${qs}`);await p.waitForFunction('window.DONE',null,{timeout:300000});
const I=await p.evaluate("window.INFO");console.log(JSON.stringify({mats:I.mats,anim:I.anim,size:I.size,t:I.t,render:I.render}));
await p.screenshot({path:out});await b.close();
