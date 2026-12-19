// node tools/headlab.mjs outdir "az=0.25,az=-0.5&dist=1.4" -> outdir/h0.jpg, h1.jpg ...
import { chromium } from 'playwright'; import fs from 'fs';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 864, height: 1152 } }); p.on('pageerror', e => console.log('PE', e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 400)); });
const views = (process.argv[3] || 'az=0.25').split(',');
for (const [i, v] of views.entries()) { await p.goto(`http://localhost:8123/src/headlab.html?${v}`); await p.waitForFunction('window.READY', null, { timeout: 180000 }); await (await p.$('canvas')).screenshot({ path: `${out}/h${i}.jpg`, quality: 90, type: 'jpeg' }); }
await b.close();
