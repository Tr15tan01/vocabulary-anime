// Procedural Canvas2D textures (seeded, deterministic)
import * as THREE from 'three';

export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function mk(c, srgb = true, rep = [1, 1]) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; return t;
}

export function asphalt() {
  const [c, g] = canvas(1024, 1024); const r = rng(7);
  g.fillStyle = '#3d3f45'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 90000; i++) { const v = 40 + r() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v + 4},${0.25 + r() * 0.35})`; g.fillRect(r() * 1024, r() * 1024, 1 + r() * 2, 1 + r() * 2); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(20,20,24,${0.05 + r() * 0.08})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 30 + r() * 120, 20 + r() * 80, r() * 3, 0, 7); g.fill(); }
  // rough map from same
  const [c2, g2] = canvas(512, 512); g2.fillStyle = '#d0d0d0'; g2.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 20000; i++) { const v = 150 + r() * 105 | 0; g2.fillStyle = `rgb(${v},${v},${v})`; g2.fillRect(r() * 512, r() * 512, 2, 2); }
  return { map: mk(c), rough: mk(c2, false) };
}

export function pavers() {
  const [c, g] = canvas(1024, 1024); const r = rng(11);
  g.fillStyle = '#6f675e'; g.fillRect(0, 0, 1024, 1024);
  const s = 128;
  for (let y = 0; y < 1024; y += s) for (let x = 0; x < 1024; x += s) {
    const v = 112 + r() * 26 | 0; g.fillStyle = `rgb(${v + 10},${v + 2},${v - 8})`; g.fillRect(x + 3, y + 3, s - 6, s - 6);
    for (let i = 0; i < 300; i++) { const w = v - 20 + r() * 40 | 0; g.fillStyle = `rgba(${w},${w - 4},${w - 10},.35)`; g.fillRect(x + r() * s, y + r() * s, 2, 2); }
  }
  g.strokeStyle = 'rgba(70,64,58,.9)'; g.lineWidth = 5;
  for (let i = 0; i <= 1024; i += s) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
  return mk(c);
}

// glass curtain wall: color map, roughness map, metalness map, emissive (lit offices)
export function facade(seed, { cols = 8, rows = 16, tint = [40, 70, 90], mull = [200, 205, 210], band = false, warmLit = 0.08 } = {}) {
  const W = 512, H = 1024; const r = rng(seed);
  const [c, g] = canvas(W, H), [cr, gr] = canvas(W, H), [cm, gm] = canvas(W, H), [ce, ge] = canvas(W, H);
  const cw = W / cols, rh = H / rows;
  g.fillStyle = `rgb(${mull})`; g.fillRect(0, 0, W, H);
  gr.fillStyle = '#909090'; gr.fillRect(0, 0, W, H);
  gm.fillStyle = '#404040'; gm.fillRect(0, 0, W, H);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = x * cw + (band ? 2 : 3), py = y * rh + (band ? rh * 0.28 : 3), pw = cw - (band ? 4 : 6), ph = rh - (band ? rh * 0.32 : 6);
    const k = 0.85 + r() * 0.3;
    const grd = g.createLinearGradient(0, py, 0, py + ph);
    grd.addColorStop(0, `rgb(${tint[0] * k | 0},${tint[1] * k | 0},${tint[2] * k | 0})`);
    grd.addColorStop(1, `rgb(${tint[0] * k * 0.75 | 0},${tint[1] * k * 0.8 | 0},${tint[2] * k * 0.85 | 0})`);
    g.fillStyle = grd; g.fillRect(px, py, pw, ph);
    const rv = 8 + r() * 14 | 0; gr.fillStyle = `rgb(${rv},${rv},${rv})`; gr.fillRect(px, py, pw, ph);
    gm.fillStyle = '#e8e8e8'; gm.fillRect(px, py, pw, ph);
    if (r() < warmLit) { ge.fillStyle = `rgba(255,${200 + r() * 40 | 0},${140 + r() * 40 | 0},${0.35 + r() * 0.4})`; ge.fillRect(px + 2, py + ph * 0.3, pw - 4, ph * 0.7 - 2); }
  }
  return { map: mk(c), rough: mk(cr, false), metal: mk(cm, false), emis: mk(ce) };
}

export function stoneFacade(seed) {
  const W = 512, H = 512; const r = rng(seed); const [c, g] = canvas(W, H);
  g.fillStyle = '#c9bca8'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) { const v = 170 + r() * 50 | 0; g.fillStyle = `rgba(${v},${v - 8},${v - 22},.4)`; g.fillRect(r() * W, r() * H, 2, 2); }
  g.strokeStyle = 'rgba(120,108,92,.6)'; g.lineWidth = 2;
  for (let y = 0; y < H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // shop windows
  g.fillStyle = '#2c3640'; for (let x = 24; x < W; x += 128) g.fillRect(x, 200, 90, 280);
  g.fillStyle = 'rgba(255,214,160,.55)'; for (let x = 24; x < W; x += 128) g.fillRect(x + 6, 330, 78, 140);
  return mk(c);
}

export function textTexture(lines, { w = 1024, h = 256, bg = 'rgba(0,0,0,0)', color = '#fff', font = '800 120px Inter', align = 'center' } = {}) {
  const [c, g] = canvas(w, h); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.font = font;
  const L = Array.isArray(lines) ? lines : [lines];
  L.forEach((l, i) => g.fillText(l, align === 'center' ? w / 2 : 20, h * (i + 0.5) / L.length));
  return mk(c);
}

export function woodTex() {
  const [c, g] = canvas(1024, 512); const r = rng(5);
  g.fillStyle = '#6b4128'; g.fillRect(0, 0, 1024, 512);
  for (let y = 0; y < 512; y += 2) { const v = r(); g.fillStyle = `rgba(${40 + v * 60 | 0},${22 + v * 30 | 0},${10 + v * 15 | 0},.25)`; g.fillRect(0, y + Math.sin(y * 0.05) * 3, 1024, 2); }
  for (let i = 0; i < 400; i++) { g.strokeStyle = `rgba(40,20,10,${r() * 0.15})`; g.beginPath(); const y = r() * 512; g.moveTo(0, y); g.bezierCurveTo(300, y + r() * 20 - 10, 700, y + r() * 20 - 10, 1024, y + r() * 10 - 5); g.stroke(); }
  return mk(c);
}

export function marbleTex() {
  const [c, g] = canvas(1024, 1024); const r = rng(9);
  g.fillStyle = '#ece8e2'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(120,115,110,${0.05 + r() * 0.15})`; g.lineWidth = 1 + r() * 3; g.beginPath(); let x = r() * 1024, y = 0; g.moveTo(x, y); for (let k = 0; k < 12; k++) { x += r() * 120 - 60; y += 90; g.lineTo(x, y); } g.stroke(); }
  return mk(c);
}

export function carpetTex() {
  const [c, g] = canvas(512, 512); const r = rng(13);
  g.fillStyle = '#3b3a40'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40000; i++) { const v = 45 + r() * 30 | 0; g.fillStyle = `rgba(${v},${v},${v + 6},.5)`; g.fillRect(r() * 512, r() * 512, 1, 1); }
  return mk(c);
}

// light-grey concrete sidewalk slabs (main-street look)
export function concrete() {
  const [c, g] = canvas(1024, 1024); const r = rng(23);
  g.fillStyle = '#a9a7a2'; g.fillRect(0, 0, 1024, 1024);
  const s = 256;
  for (let y = 0; y < 1024; y += s) for (let x = 0; x < 1024; x += s) {
    const v = 162 + r() * 14 | 0; g.fillStyle = `rgb(${v},${v - 1},${v - 5})`; g.fillRect(x + 2, y + 2, s - 4, s - 4);
    for (let i = 0; i < 1400; i++) { const w = v - 25 + r() * 50 | 0; g.fillStyle = `rgba(${w},${w},${w - 4},.25)`; g.fillRect(x + r() * s, y + r() * s, 2, 2); }
  }
  g.strokeStyle = 'rgba(110,106,100,.75)'; g.lineWidth = 3;
  for (let i = 0; i <= 1024; i += s) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
  return mk(c);
}
