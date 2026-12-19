// usage: node tools/render.mjs outdir scale startFrame endFrame(excl)  -> outdir/f_XXXXX.jpg (skips existing)
import {chromium} from 'playwright'; import fs from 'fs';
const [out, scale, a, b] = process.argv.slice(2); const s0 = +a, s1 = +b;
fs.mkdirSync(out, {recursive: true});
const W = Math.round(1080 * scale), H = Math.round(1920 * scale);
const br = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const p = await br.newPage({viewport: {width: W, height: H}});
p.on('pageerror', e => console.log('PE', e.message)); p.on('crash', () => { console.log('CRASH'); process.exit(2); });
await p.goto(`http://localhost:8123/src/index.html?scale=${scale}`); await p.waitForFunction('window.READY', null, {timeout: 900000});
const t0 = Date.now(); let n = 0;
// warm-up: render previous frame so motion-blur/pose state is continuous
if (s0 > 0) await p.evaluate(f => window.renderFrame(f), s0 - 1);
for (let f = s0; f < s1; f++) {
  const fn = `${out}/f_${String(f).padStart(5, '0')}.jpg`;
  if (fs.existsSync(fn)) continue;
  await p.evaluate(f => window.renderFrame(f), f);
  const d = await p.evaluate(() => window.frameJPEG(0.94));
  fs.writeFileSync(fn + '.tmp', Buffer.from(d.split(',')[1], 'base64')); fs.renameSync(fn + '.tmp', fn); n++;
  if (n % 30 === 0) console.log(`frame ${f} avg ${((Date.now() - t0) / n / 1000).toFixed(2)}s`);
}
console.log('DONE', s0, s1); await br.close();
