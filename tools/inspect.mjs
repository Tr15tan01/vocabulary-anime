import {chromium} from 'playwright';
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:600,height:800}});
p.on('console',m=>{if(m.type()==='error')console.log('ERR',m.text())});p.on('pageerror',e=>console.log('PE',e.message));
for(const m of process.argv.slice(2)){for(const face of ['', '1']){
await p.goto(`http://localhost:8123/tools/inspect.html?m=${m}&face=${face}`);await p.waitForFunction('window.DONE',null,{timeout:120000});
if(!face){const info=await p.evaluate('window.INFO');console.log('=== '+m, JSON.stringify(info).slice(0,3000));}
await p.screenshot({path:`/tmp/claude-0/s/655851343443/scratchpad/insp_${m}${face?'_face':''}.png`});}}
await b.close();
