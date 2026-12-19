// usage: node tools/stills.mjs outdir scale t1,t2,...
import {chromium} from 'playwright'; import fs from 'fs';
const [out, scale, times, extra=''] = process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const W=Math.round(1080*scale), H=Math.round(1920*scale);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:W,height:H}});
p.on('pageerror',e=>console.log('PE',e.message,e.stack?.split('\n').slice(0,3).join(' | ')));p.on('console',m=>{if(m.type()==='error'||m.text().startsWith('[S]'))console.log(m.type(),m.text().slice(0,300))});
p.on('response',r=>{if(r.status()>=400)console.log('404',r.url())});p.on('crash',()=>console.log('PAGE CRASH'));const t0=Date.now();
await p.goto(`http://localhost:8123/src/index.html?scale=${scale}${extra}`);await p.waitForFunction('window.READY',null,{timeout:900000});
console.log('init',(Date.now()-t0)/1000);
for(const ts of times.split(',')){ const f=Math.round(parseFloat(ts)*30); const a=Date.now();
  await p.evaluate(f=>window.renderFrame(f),f); const d=await p.evaluate(()=>window.frameJPEG(0.9));
  fs.writeFileSync(`${out}/f_${String(f).padStart(5,'0')}.jpg`,Buffer.from(d.split(',')[1],'base64')); console.log('frame',f,(Date.now()-a)/1000); }
await b.close();
