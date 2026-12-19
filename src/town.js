// Small-town main street (after the reference): colourful 3-4 storey buildings with white trims and cornices,
// storefronts with colourful displays, striped awnings, shop signs, glossy windows that catch the sun,
// leafy street trees, globe lamps, red hydrants, green hills and puffy clouds. Geometry is merged per material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './textures.js';

const COLS = ['#3f63a8', '#2f7a4a', '#e2c45c', '#b8423a', '#2f8f8f', '#8a6ab8', '#e9dcc0', '#7fb0d8', '#d8833c', '#d98ca2', '#efeee8', '#9a4a3a', '#8fd1b4', '#2c4570', '#b9a6d8', '#c8b03a'];
const SHOPS = ['PENNY DINER', 'PINE ST. BOOKS', 'LIGHT GIFTS', 'HARDWARE', 'TOY SHOP', 'BAKERY', 'FLOWERS', 'COFFEE', 'BARBER', 'PHARMACY', 'MUSIC', 'SHOES', 'DELI', 'ANTIQUES', 'CYCLES', 'PIZZA'];
const AWN = ['#2f8f8f', '#c8323a', '#2c4f9a', '#2f7a4a', '#e0a020', '#7a4aa8'];
const FW = 512, FH = 640;              // facade texture px (mapped onto the whole front)

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; }
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };

// facade layout in texture space: ground floor 30%, upper floors equal
function layout(floors) { const g = 0.3; const up = (1 - g - 0.06) / (floors - 1); return { g, up, top: 0.06 }; }

function paintFacade(v) {
  const r = rng(101 + v.seed), [c, g] = cv(FW, FH), [cr, gr] = cv(FW, FH);
  const Lt = layout(v.floors), col = v.col;
  // wall + stucco / brick
  g.fillStyle = col; g.fillRect(0, 0, FW, FH);
  for (let i = 0; i < 9000; i++) { const a = r() * 0.05; g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; g.fillRect(r() * FW, r() * FH, 2, 2); }
  if (v.brick) { g.strokeStyle = 'rgba(60,30,25,0.25)'; g.lineWidth = 1; for (let y = 0; y < FH; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(FW, y); g.stroke(); for (let x = (y / 8 % 2) * 12; x < FW; x += 24) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8); g.stroke(); } } }
  gr.fillStyle = '#e0e0e0'; gr.fillRect(0, 0, FW, FH);           // roughness: wall matte
  const trim = v.trim;
  // corner pilasters
  g.fillStyle = trim; g.fillRect(0, 0, 14, FH * (1 - Lt.g)); g.fillRect(FW - 14, 0, 14, FH * (1 - Lt.g));
  // cornice band (painted; a 3D cornice sits on top)
  g.fillStyle = trim; g.fillRect(0, 0, FW, FH * Lt.top * 0.8);
  g.fillStyle = shade(trim, 0.8); for (let x = 6; x < FW; x += 16) g.fillRect(x, FH * Lt.top * 0.8, 8, 8);
  // upper floor windows
  const nwin = v.wins, pad = 40, ww = (FW - pad * 2) / nwin;
  for (let f = 0; f < v.floors - 1; f++) {
    const y0 = FH * (Lt.top + f * Lt.up), fh = FH * Lt.up;
    for (let k = 0; k < nwin; k++) {
      const wx = pad + k * ww + ww * 0.2, wwid = ww * 0.6, wy = y0 + fh * 0.2, wh = fh * 0.62;
      // lintel + sill + frame
      g.fillStyle = trim; g.fillRect(wx - 7, wy - 12, wwid + 14, 10); g.fillRect(wx - 9, wy + wh + 2, wwid + 18, 9);
      g.fillStyle = trim; g.fillRect(wx - 5, wy - 3, wwid + 10, wh + 6);
      // glass: deep blue with sky reflection gradient + diagonal glints
      const gg = g.createLinearGradient(wx, wy, wx + wwid * 0.4, wy + wh); gg.addColorStop(0, '#9cc4e8'); gg.addColorStop(0.35, '#3d6a98'); gg.addColorStop(1, '#16263c');
      g.fillStyle = gg; g.fillRect(wx, wy, wwid, wh);
      if (r() < 0.35) { g.fillStyle = ['#f2e6c8', '#e8d0d0', '#d8e0c8'][k % 3]; g.fillRect(wx + 2, wy + 2, wwid - 4, wh * (0.2 + r() * 0.3)); }   // blinds
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(wx + wwid * 0.15, wy + wh); g.lineTo(wx + wwid * 0.45, wy); g.lineTo(wx + wwid * 0.6, wy); g.lineTo(wx + wwid * 0.3, wy + wh); g.fill();
      g.fillStyle = trim; g.fillRect(wx + wwid / 2 - 2, wy, 4, wh); g.fillRect(wx, wy + wh * 0.45 - 2, wwid, 4);   // muntins
      gr.fillStyle = '#141414'; gr.fillRect(wx, wy, wwid, wh);      // glossy glass
    }
    if (f < v.floors - 2) { g.fillStyle = shade(col, 0.88); g.fillRect(0, y0 + fh - 3, FW, 3); }
  }
  // sign band + storefront
  const gy = FH * (1 - Lt.g), sb = FH * Lt.g * 0.22;
  g.fillStyle = v.signBg; g.fillRect(0, gy, FW, sb);
  g.fillStyle = trim; g.fillRect(0, gy - 4, FW, 6); g.fillRect(0, gy + sb, FW, 5);
  const sy = gy + sb + 5, sh = FH - sy - 16;
  g.fillStyle = shade(v.signBg, 0.9); g.fillRect(0, sy, FW, sh + 16);
  const door = FW * (0.42 + (v.seed % 3) * 0.12);
  const panes = [[18, door - 50], [door + 50, FW - 18]];
  for (const [a, b] of panes) {
    const gg = g.createLinearGradient(a, sy, b, sy + sh); gg.addColorStop(0, '#6e8fae'); gg.addColorStop(0.5, '#33465a'); gg.addColorStop(1, '#1d2633'); g.fillStyle = gg; g.fillRect(a, sy + 6, b - a, sh - 6);
    // display: shelves with colourful goods (like the reference shops)
    for (let row = 0; row < 3; row++) { const yy = sy + 20 + row * (sh - 30) / 3;
      g.fillStyle = 'rgba(240,235,225,0.85)'; g.fillRect(a + 6, yy + (sh - 30) / 3 - 8, b - a - 12, 4);
      for (let x = a + 10; x < b - 18; x += 9 + r() * 10) { if (r() < 0.25) continue; g.fillStyle = ['#e84a4a', '#f2c230', '#3a8ee8', '#4ac46a', '#f28a30', '#b45ad8', '#ffffff', '#2ab8b0'][r() * 8 | 0]; const hh = 10 + r() * 18; g.fillRect(x, yy + (sh - 30) / 3 - 8 - hh, 7 + r() * 5, hh); } }
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.moveTo(a + (b - a) * 0.1, sy + sh); g.lineTo(a + (b - a) * 0.35, sy + 6); g.lineTo(a + (b - a) * 0.5, sy + 6); g.lineTo(a + (b - a) * 0.25, sy + sh); g.fill();
    g.strokeStyle = trim; g.lineWidth = 6; g.strokeRect(a, sy + 6, b - a, sh - 6);
    for (let k = 1; k < 3; k++) { g.fillStyle = trim; g.fillRect(a + (b - a) * k / 3 - 2, sy + 6, 4, sh - 6); }
    gr.fillStyle = '#1a1a1a'; gr.fillRect(a, sy + 6, b - a, sh - 6);
  }
  // door
  g.fillStyle = shade(trim, 0.95); g.fillRect(door - 36, sy + 2, 72, sh + 14);
  const dg = g.createLinearGradient(door, sy, door, FH); dg.addColorStop(0, '#5a7896'); dg.addColorStop(1, '#1a2230'); g.fillStyle = dg; g.fillRect(door - 26, sy + 12, 52, sh - 4);
  g.fillStyle = '#c9a25d'; g.fillRect(door + 14, sy + sh * 0.55, 4, 18);
  // kick plate
  g.fillStyle = shade(col, 0.6); g.fillRect(0, FH - 16, FW, 16);
  return { map: tex(c), rough: tex(cr, false) };
}

function signTex(text, bg, fg) {
  const [c, g] = cv(1024, 160); g.fillStyle = bg; g.fillRect(0, 0, 1024, 160);
  g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(10, 10, 1004, 140);
  g.fillStyle = fg; g.font = 'bold 92px "Georgia", "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = 92; while (g.measureText(text).width > 940 && s > 40) { s -= 4; g.font = `bold ${s}px "Georgia", serif`; }
  g.fillText(text, 512, 84); return tex(c);
}
function awningTex(col) {
  const [c, g] = cv(256, 128); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f6f3ea' : col; g.fillRect(i * 32, 0, 32, 128); }
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 110, 256, 18); return tex(c);
}
function cloudTex(seed) {
  const r = rng(seed), [c, g] = cv(512, 256);
  for (let i = 0; i < 26; i++) { const x = 90 + r() * 330, y = 150 - r() * 70 + Math.abs(x - 256) * 0.15, rad = 30 + r() * 55;
    const gr = g.createRadialGradient(x, y - rad * 0.3, rad * 0.1, x, y, rad); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.7, 'rgba(246,248,252,0.85)'); gr.addColorStop(1, 'rgba(235,240,248,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
  const sh = g.createLinearGradient(0, 120, 0, 220); sh.addColorStop(0, 'rgba(200,210,225,0)'); sh.addColorStop(1, 'rgba(170,185,205,0.35)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = sh; g.fillRect(0, 0, 512, 256);
  return tex(c);
}

// box with per-vertex colour (walls, roofs) -> merged
function cbox(w, h, d, x, y, z, col, roofCol, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(x, y, z);
  const n = g.attributes.normal, cs = new Float32Array(n.count * 3), a = new THREE.Color(col), b = new THREE.Color(roofCol ?? col);
  for (let i = 0; i < n.count; i++) { const c = n.getY(i) > 0.5 ? b : a; cs[i * 3] = c.r; cs[i * 3 + 1] = c.g; cs[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(cs, 3)); return g;
}
function wbox(w, h, d, x, y, z, ry = 0) { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(x, y, z); return g; }

export function buildTown(W, { CROSS_X, CROSS_HALF, PLAZA_X, HQ }) {
  const R = rng(7);
  const NV = 16, variants = [];
  for (let v = 0; v < NV; v++) {
    const col = COLS[v], light = new THREE.Color(col).getHSL({}).l > 0.75;
    const vv = { seed: v, col, floors: 3 + (v % 3 === 0 ? 1 : 0) + (v % 5 === 0 ? 1 : 0), wins: 3 + (v % 2), brick: v === 11 || v === 3, trim: light ? '#7a8a9a' : '#f4f2ec', signBg: ['#1f2f4f', '#5a1e22', '#f4f2ec', '#22443a', '#2b2b2f'][v % 5] };
    vv.tex = paintFacade(vv); vv.mat = new THREE.MeshStandardMaterial({ map: vv.tex.map, roughnessMap: vv.tex.rough, roughness: 1, metalness: 0.15, envMapIntensity: 1.6 });
    vv.parts = []; variants.push(vv);
  }
  const walls = [], trims = [], awn = AWN.map(() => []), signs = SHOPS.map(() => []);
  const trimM = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.6 });
  const wallM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  let bi = 0;
  // one building: front face at local z = 0 facing +z, centred x; placed with (x, z, rot)
  const building = (cx, cz, ry, w, d) => {
    const v = variants[(bi * 7 + (bi >> 2)) % NV], fl = v.floors, H = 4.3 + (fl - 1) * 3.4; bi++;
    const s = Math.sin(ry), c = Math.cos(ry), P = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
    const [bx, bz] = P(0, -d / 2);
    walls.push(cbox(w, H, d, bx, H / 2, bz, v.col, 0x5d5a57, ry));
    // facade plane slightly in front
    const fp = new THREE.PlaneGeometry(w, H); fp.rotateY(ry); const [fx, fz] = P(0, 0.02); fp.translate(fx, H / 2, fz); v.parts.push(fp);
    // cornice (3D) + parapet
    const [kx, kz] = P(0, 0.22); trims.push(wbox(w + 0.5, 0.42, 0.55, kx, H + 0.05, kz, ry), wbox(w + 0.3, 0.16, 0.7, kx, H - 0.28, kz, ry));
    // sign band ledge + window sills (3D strips per floor)
    const Lt = layout(fl);
    for (let f = 0; f < fl - 1; f++) { const yy = H * (1 - (Lt.top + f * Lt.up + Lt.up * 0.82)); const [sx, sz] = P(0, 0.08); trims.push(wbox(w - 0.9, 0.07, 0.16, sx, yy, sz, ry)); }
    const gyT = H * Lt.g;
    // awning: sloped striped plane + valance
    const ai = (bi * 5) % AWN.length, aw = w * 0.86, depth = 1.25;
    const ag = new THREE.PlaneGeometry(aw, Math.hypot(depth, 0.7)); ag.rotateX(-Math.PI / 2 + Math.atan2(0.7, depth)); ag.rotateY(ry); const [ax, az] = P(0, depth / 2 + 0.05); ag.translate(ax, gyT - 0.55, az); awn[ai].push(ag);
    const vg = new THREE.PlaneGeometry(aw, 0.28); vg.rotateY(ry); const [vx, vz] = P(0, depth + 0.06); vg.translate(vx, gyT - 0.9 - 0.14, vz); awn[ai].push(vg);
    // shop sign on the sign band
    const si = (bi * 3) % SHOPS.length, sw = Math.min(w * 0.8, 8.5);
    const sgn = new THREE.PlaneGeometry(sw, sw * 0.156); sgn.rotateY(ry); const [qx, qz] = P(0, 0.07); sgn.translate(qx, gyT + 0.02 + (H * Lt.g * 0.22) / 2 - 0.15, qz); signs[si].push(sgn);
  };
  const avoid = (a, b, ranges) => ranges.some(([p, q]) => b > p && a < q);
  // avenue: both sides
  for (const side of [1, -1]) {
    let x = -235;
    const block = side > 0 ? [[CROSS_X - CROSS_HALF - 7.5, CROSS_X + CROSS_HALF + 7.5], [PLAZA_X - 17, PLAZA_X + 17]] : [[CROSS_X - CROSS_HALF - 7.5, CROSS_X + CROSS_HALF + 7.5], [HQ.x - HQ.w / 2 - 6, HQ.x + HQ.w / 2 + 6]];
    while (x < 340) {
      const w = 8 + R() * 5.5;
      if (!avoid(x, x + w, block)) building(x + w / 2, side * 15.2, side > 0 ? Math.PI : 0, w, 12 + R() * 3);
      x += w + (R() < 0.15 ? 1.2 : 0.02);
    }
  }
  // cross street: buildings facing the cross street (x = CROSS_X +- 14.6)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    let z = 15.6;
    while (z < 140) { const w = 8 + R() * 5; building(CROSS_X + sx * 14.6, sz * (z + w / 2), sx > 0 ? -Math.PI / 2 : Math.PI / 2, w, 12); z += w + 0.02; }
  }
  // second row (behind the main buildings) so aerials read as a town, slightly taller
  for (const side of [1, -1]) for (let x = -230; x < 330; x += 14 + R() * 6) {
    if (Math.abs(x - CROSS_X) < 24) continue;
    if (side < 0 && Math.abs(x - HQ.x) < HQ.w) continue;
    if (side > 0 && Math.abs(x - PLAZA_X) < 22) continue;
    building(x, side * (32 + R() * 3), side > 0 ? Math.PI : 0, 11 + R() * 4, 11);
  }
  const G = new THREE.Group(); G.name = 'town'; W.add(G);
  const add = (geos, mat, cast = true) => { if (!geos.length) return; const m = new THREE.Mesh(mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g), false), mat); m.castShadow = cast; m.receiveShadow = true; G.add(m); return m; };
  add(walls, wallM);
  for (const v of variants) add(v.parts, v.mat, false);
  add(trims, trimM);
  AWN.forEach((c, i) => add(awn[i], new THREE.MeshStandardMaterial({ map: awningTex(c), roughness: 0.75, side: THREE.DoubleSide })));
  SHOPS.forEach((t, i) => add(signs[i], new THREE.MeshStandardMaterial({ map: signTex(t, ['#f4f2ec', '#1f2f4f', '#7a1f24', '#f2c230'][i % 4], ['#1f3f8a', '#f4f2ec', '#f4e6c8', '#2a1a0a'][i % 4]), roughness: 0.5 }), false));
  return G;
}

// leafy street tree (trunk + branches + many leaf clumps in 3 greens)
const leafTex = (() => { const [c, g] = cv(256, 256); const r = rng(5); g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const v = 90 + r() * 165 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 2 + r() * 4, 1 + r() * 2.5, r() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const leafMs = [0x4f8a32, 0x5f9a3a, 0x3f7a2c, 0x6fa646].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, map: leafTex, bumpMap: leafTex, bumpScale: 2 }));
const trunkM = new THREE.MeshStandardMaterial({ color: 0x6a5642, roughness: 0.9 });
const clump = (() => { const g = new THREE.IcosahedronGeometry(0.62, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + 0.18 * Math.sin(x * 9.1) * Math.sin(y * 8.3 + 1) * Math.sin(z * 7.7 + 2); p.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals(); return g; })();
export function streetTrees(parent, spots) {
  const leafGeo = [[], [], [], []], trunk = [];
  for (const [x, z, seed] of spots) {
    const r = rng(seed), y0 = 0.15;
    const tg = new THREE.CylinderGeometry(0.09, 0.15, 3.4, 8); tg.translate(x, y0 + 1.7, z); trunk.push(tg);
    for (let b = 0; b < 4; b++) { const a = b * 1.57 + r(); const bg = new THREE.CylinderGeometry(0.04, 0.07, 1.6, 6); bg.translate(0, 0.8, 0); bg.rotateZ(0.7); bg.rotateY(a); bg.translate(x, y0 + 2.9, z); trunk.push(bg); }
    const n = 20 + (r() * 8 | 0);
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 1.9, y = 3.4 + r() * 2.6 - rr * 0.35, s = 0.75 + r() * 0.6;
      const g = clump.clone(); g.scale(s, s * 0.85, s); g.rotateY(r() * 6); g.translate(x + Math.cos(a) * rr, y0 + y, z + Math.sin(a) * rr); leafGeo[k % 4].push(g);
    }
  }
  const out = new THREE.Group(); parent.add(out);
  const m = new THREE.Mesh(mergeGeometries(trunk.map(g => g.toNonIndexed())), trunkM); m.castShadow = true; m.receiveShadow = true; out.add(m);
  leafGeo.forEach((gs, i) => { const lm = new THREE.Mesh(mergeGeometries(gs.map(g => g.toNonIndexed())), leafMs[i]); lm.castShadow = true; lm.receiveShadow = true; out.add(lm); });
  return out;
}
// globe street lamps + hydrants (merged)
export function lampsAndHydrants(parent, lamps, hydrants) {
  const pole = [], globe = [], red = [], cap = [];
  for (const [x, z] of lamps) {
    const p = new THREE.CylinderGeometry(0.06, 0.09, 4.2, 10); p.translate(x, 0.15 + 2.1, z); pole.push(p);
    const b = new THREE.CylinderGeometry(0.16, 0.2, 0.4, 10); b.translate(x, 0.35, z); pole.push(b);
    const c = new THREE.CylinderGeometry(0.1, 0.06, 0.25, 10); c.translate(x, 4.4, z); pole.push(c);
    const g = new THREE.SphereGeometry(0.26, 18, 12); g.translate(x, 4.75, z); globe.push(g);
  }
  for (const [x, z] of hydrants) {
    const b = new THREE.CylinderGeometry(0.13, 0.15, 0.55, 12); b.translate(x, 0.15 + 0.28, z); red.push(b);
    const t = new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); t.translate(x, 0.15 + 0.55, z); red.push(t);
    for (const s of [-1, 1]) { const n = new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8); n.rotateZ(Math.PI / 2); n.translate(x + s * 0.17, 0.15 + 0.4, z); cap.push(n); }
  }
  const mk = (gs, mat) => { const m = new THREE.Mesh(mergeGeometries(gs.map(g => g.toNonIndexed())), mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); };
  mk(pole, new THREE.MeshStandardMaterial({ color: 0x1d1f22, metalness: 0.5, roughness: 0.45 }));
  mk(globe, new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, clearcoat: 1, emissive: 0xfff6e8, emissiveIntensity: 0.25 }));
  mk(red, new THREE.MeshStandardMaterial({ color: 0xc8231e, roughness: 0.45, metalness: 0.2 }));
  mk(cap, new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 0.8, roughness: 0.3 }));
}
// rolling green hills + puffy clouds
export function landscape(parent) {
  const r = rng(77), hills = [];
  for (let k = 0; k < 26; k++) {
    const g = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); const sx = 120 + r() * 160, sy = 40 + r() * 60;
    const end = k % 2 ? 1 : -1, ang = (r() - 0.5) * 1.6;
    g.scale(sx, sy, sx * (0.6 + r() * 0.5)); g.translate(end > 0 ? 620 + r() * 260 : -480 - r() * 260, -4, Math.sin(ang) * 420); hills.push(g);
  }
  const hm = new THREE.Mesh(mergeGeometries(hills.map(g => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: 0x5f8f42, roughness: 0.95 }));
  hm.receiveShadow = true; parent.add(hm);
  // tree dots on hills
  const dots = []; for (let k = 0; k < 400; k++) { const end = k % 2 ? 1 : -1; const x = end > 0 ? 560 + r() * 380 : -420 - r() * 380, z = (r() - 0.5) * 700; const g = new THREE.SphereGeometry(4 + r() * 4, 6, 5); g.translate(x, 6 + r() * 20, z); dots.push(g); }
  parent.add(new THREE.Mesh(mergeGeometries(dots.map(g => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: 0x3f6f2e, roughness: 1 })));
  // clouds (billboard planes facing the avenue axis both ways + some across)
  const ct = [1, 2, 3, 4].map(s => cloudTex(s * 13));
  for (let k = 0; k < 46; k++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: ct[k % 4], transparent: true, depthWrite: false, fog: false }));
    const ang = r() * Math.PI * 2, d = 900 + r() * 700, s = 260 + r() * 340; m.scale.set(s, s, 1);
    m.position.set(Math.cos(ang) * d, 180 + r() * 320, Math.sin(ang) * d); m.lookAt(0, m.position.y * 0.6, 0); m.renderOrder = -1; parent.add(m);
  }
}

// ---------- HQ forecourt + south sidewalk dressing (ending scene): paved plaza, tree planters, benches, bollards,
// flags, fountain, coffee kiosk, bike hoops, parking meters, bins, newspaper boxes, bus shelter ----------
export function hqPlaza(parent, HQ, pavTex) {
  const g = new THREE.Group(); parent.add(g);
  const x0 = HQ.x - HQ.w / 2 - 6, x1 = HQ.x + HQ.w / 2 + 6, zF = HQ.z + HQ.d / 2;   // plaza from the sidewalk (z=-15) to the lobby
  const P = { stone: [], dark: [], steel: [], wood: [], soil: [], white: [], red: [], green: [], water: [], glass: [], hedge: [], yellow: [] };
  const B = (k, w, h, d, x, y, z, ry = 0) => { const b = new THREE.BoxGeometry(w, h, d); if (ry) b.rotateY(ry); b.translate(x, y, z); P[k].push(b); };
  const Cy = (k, r0, r1, h, x, y, z, seg = 12) => { const c = new THREE.CylinderGeometry(r0, r1, h, seg); c.translate(x, y, z); P[k].push(c); };
  // paved forecourt slab
  pavTex.repeat.set((x1 - x0) / 4, (-15.2 - zF) / -4);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.15, -15.2 - zF), new THREE.MeshStandardMaterial({ map: pavTex, roughness: 0.75 }));
  slab.position.set((x0 + x1) / 2, 0.075, (zF - 15.2) / 2); slab.receiveShadow = true; g.add(slab);
  const door = HQ.x, clearX = x => Math.abs(x - door) < 5;
  // two rows of trees in stone planters, benches between them
  const spots = [];
  for (const z of [-17.8, -22.6]) for (let x = x0 + 4; x < x1 - 3; x += 7) {
    if (clearX(x)) continue;
    B('stone', 1.9, 0.6, 1.9, x, 0.45, z); B('soil', 1.6, 0.05, 1.6, x, 0.76, z); spots.push([x, z, (x * 31 + z * 7) | 0]);
    if (z > -20 && x + 3.5 < x1 - 3 && !clearX(x + 3.5)) {   // bench: slatted seat + back + steel legs
      for (let k = 0; k < 4; k++) B('wood', 1.8, 0.04, 0.09, x + 3.5, 0.62, z - 0.16 + k * 0.11);
      for (let k = 0; k < 3; k++) B('wood', 1.8, 0.09, 0.035, x + 3.5, 0.78 + k * 0.12, z - 0.24, 0);
      for (const s of [-0.75, 0.75]) { B('steel', 0.05, 0.47, 0.5, x + 3.5 + s, 0.38, z); B('steel', 0.05, 0.45, 0.05, x + 3.5 + s, 0.85, z - 0.25); }
    }
  }
  // hedges along the lobby glass
  for (let x = x0 + 3; x < x1 - 3; x += 4.2) if (!clearX(x)) { B('stone', 3.8, 0.45, 1.0, x, 0.37, zF + 1.2); B('hedge', 3.6, 0.55, 0.8, x, 0.85, zF + 1.2); }
  // steel bollards along the sidewalk edge of the plaza (gap at the entrance path)
  for (let x = x0 + 1; x <= x1 - 1; x += 1.8) if (!clearX(x) || Math.abs(x - door) > 3.2) { Cy('steel', 0.08, 0.09, 0.85, x, 0.57, -15.6, 14); Cy('steel', 0.095, 0.095, 0.04, x, 0.98, -15.6, 14); }
  // flagpoles + flags
  const flagCols = ['red', 'white', 'green'];
  for (let i = 0; i < 3; i++) { const x = HQ.x + 9 + i * 2.4, z = zF + 3.2; Cy('steel', 0.05, 0.07, 10, x, 5.15, z, 10); Cy('steel', 0.09, 0.09, 0.12, x, 10.2, z, 10); B(flagCols[i], 1.7, 1.05, 0.02, x + 0.88, 9.4, z); }
  // fountain: round stone basin, water disc, centre bowl
  { const fx = HQ.x - 11, fz = -20.2; Cy('stone', 2.4, 2.5, 0.5, fx, 0.4, fz, 40); Cy('water', 2.2, 2.2, 0.04, fx, 0.6, fz, 40); Cy('stone', 0.35, 0.5, 1.1, fx, 0.95, fz, 20); Cy('stone', 0.9, 0.5, 0.25, fx, 1.55, fz, 24); Cy('water', 0.8, 0.8, 0.03, fx, 1.67, fz, 24); }
  // coffee kiosk with striped umbrella
  { const kx = x0 + 2.4, kz = -19.6; B('wood', 2.0, 1.05, 1.0, kx, 0.68, kz); B('white', 2.1, 0.05, 1.1, kx, 1.23, kz); Cy('steel', 0.035, 0.035, 2.4, kx, 1.35, kz + 0.9, 8);
    const um = new THREE.ConeGeometry(1.6, 0.55, 16, 1, true); um.translate(kx, 2.75, kz + 0.9); P.red.push(um);
    for (let i = 0; i < 3; i++) Cy('white', 0.05, 0.04, 0.12, kx - 0.5 + i * 0.5, 1.32, kz); }
  // bike hoops
  for (let i = 0; i < 5; i++) { const tg = new THREE.TorusGeometry(0.38, 0.03, 8, 20, Math.PI); tg.translate(x1 - 5 - i * 0.9, 0.15, -16.6); P.steel.push(tg); }
  // south sidewalk furniture near the kerb (behind the parked cars): parking meters, bins, newspaper boxes, bus shelter
  for (let x = HQ.x - 36; x < HQ.x + 36; x += 6.5) {
    Cy('dark', 0.035, 0.035, 1.1, x, 0.7, -8.55, 8); B('dark', 0.16, 0.3, 0.12, x, 1.35, -8.55); B('glass', 0.1, 0.08, 0.005, x, 1.4, -8.48);
  }
  for (const x of [HQ.x - 27, HQ.x - 5.5, HQ.x + 16]) { Cy('green', 0.28, 0.25, 0.9, x, 0.6, -9.1, 16); Cy('dark', 0.3, 0.3, 0.06, x, 1.08, -9.1, 16); }
  for (const [x, k] of [[HQ.x - 20, 'red'], [HQ.x - 19.3, 'yellow'], [HQ.x - 18.6, 'green']]) { B(k, 0.55, 0.95, 0.5, x, 0.62, -14.4); B('glass', 0.4, 0.25, 0.01, x, 0.85, -14.14); }
  { const sx = HQ.x + 24, sz = -9.4; B('glass', 3.6, 2.2, 0.03, sx, 1.35, sz - 0.9); B('glass', 0.03, 2.2, 1.4, sx - 1.8, 1.35, sz - 0.25); B('dark', 3.9, 0.1, 1.9, sx, 2.5, sz - 0.2);
    for (const s of [-1.8, 1.8]) B('dark', 0.08, 2.4, 0.08, sx + s, 1.35, sz - 0.9); B('wood', 2.6, 0.05, 0.4, sx, 0.62, sz - 0.6); B('yellow', 0.7, 1.2, 0.04, sx + 1.2, 1.4, sz - 0.86); }
  const MAT = {
    stone: new THREE.MeshStandardMaterial({ color: 0xb7ada0, roughness: 0.8 }), dark: new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.5, metalness: 0.4 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.3, metalness: 0.9 }), wood: new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.7 }),
    soil: new THREE.MeshStandardMaterial({ color: 0x3a2c20, roughness: 1 }), white: new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.6 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc52f2a, roughness: 0.6, side: THREE.DoubleSide }), green: new THREE.MeshStandardMaterial({ color: 0x2f6b46, roughness: 0.55 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xf0c23a, roughness: 0.55 }), hedge: new THREE.MeshStandardMaterial({ color: 0x3c6a2a, roughness: 0.95 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x4f86a6, roughness: 0.05, metalness: 0.1, clearcoat: 1, envMapIntensity: 1.6 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9fb7c6, roughness: 0.05, transparent: true, opacity: 0.4, envMapIntensity: 1.5, depthWrite: false }),
  };
  for (const [k, gs] of Object.entries(P)) if (gs.length) { const m = new THREE.Mesh(mergeGeometries(gs.map(x => x.index ? x.toNonIndexed() : x)), MAT[k]); m.castShadow = k !== 'glass' && k !== 'water'; m.receiveShadow = true; g.add(m); }
  streetTrees(g, spots);
  return g;
}
