import {chromium} from 'playwright'; import fs from 'fs';
const out = process.argv[2]; fs.mkdirSync(out, {recursive: true});
const b = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p = await b.newPage({viewport:{width:720,height:1280}}); p.on('pageerror', e => console.log('PE', e.message)); p.on('console', m => { if (m.type()==='error') console.log(m.text()); });
for (const v of (process.argv[3] || '0,1,2,3,4,5').split(',')) { await p.goto(`http://localhost:8123/src/carlab.html?view=${v}${process.argv[4]||''}`); await p.waitForFunction('window.READY', null, {timeout: 120000}); await p.screenshot({path: `${out}/v${v}.jpg`, quality: 88, type: 'jpeg'}); }
await b.close();
