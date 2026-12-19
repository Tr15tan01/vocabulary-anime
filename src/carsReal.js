// Realistic procedural cars (family sedan, supermini hatch, SUV, taxi) modelled after everyday European cars:
// lofted body with real wheel arches, glass greenhouse with pillars + roof, visible interior & stickman driver,
// chrome grille bars, LED headlights, wraparound tail lights, 5 twin-spoke alloys with brake discs, door seams, mirrors.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

export const TYPES = {
  sedan: { L: 4.68, W: 1.74, r: 0.315, wb: [1.36, -1.34], sill: 0.3, bumpF: 0.34, hoodF: 0.8, belt: 0.99, deckR: 1.0, zA: 0.78, zR1: 0.02, zR2: -0.86, zC: -1.5, roof: 1.46, zB: -0.36, cW: 0.2, n: 5 },
  hatch: { L: 3.98, W: 1.69, r: 0.31, wb: [1.23, -1.22], sill: 0.31, bumpF: 0.35, hoodF: 0.79, belt: 0.97, deckR: 0.97, zA: 0.74, zR1: 0.0, zR2: -1.38, zC: -1.86, roof: 1.47, zB: -0.42, cW: 0.32, n: 5 },
  suv: { L: 4.62, W: 1.86, r: 0.37, wb: [1.4, -1.32], sill: 0.42, bumpF: 0.45, hoodF: 0.98, belt: 1.14, deckR: 1.12, zA: 0.86, zR1: 0.12, zR2: -1.72, zC: -2.12, roof: 1.74, zB: -0.42, cW: 0.26, n: 4.5 },
};
TYPES.taxi = TYPES.sedan;

// ---------------- materials ----------------
const paintCache = new Map();
export function realPaint(hex) {
  if (paintCache.has(hex)) return paintCache.get(hex);
  const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl);
  const m = new THREE.MeshPhysicalMaterial({ color: hex, metalness: hsl.s < 0.12 ? 0.6 : 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.35 });
  paintCache.set(hex, m); return m;
}
const MAT = {
  glass: new THREE.MeshPhysicalMaterial({ color: 0x151b23, metalness: 0.15, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0, transparent: true, opacity: 0.8, envMapIntensity: 2.6, depthWrite: false }),
  black: new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.45, metalness: 0.2 }),
  matte: new THREE.MeshStandardMaterial({ color: 0x1d1e21, roughness: 0.85 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xf2f4f8, metalness: 1, roughness: 0.08, envMapIntensity: 1.6 }),
  alloy: new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 0.85, roughness: 0.26, envMapIntensity: 1.6 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.82 }),
  disc: new THREE.MeshStandardMaterial({ color: 0x77777a, metalness: 0.8, roughness: 0.45 }),
  lens: new THREE.MeshPhysicalMaterial({ color: 0xeef4ff, metalness: 0, roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.35, envMapIntensity: 2, depthWrite: false }),
  reflector: new THREE.MeshStandardMaterial({ color: 0xe8ecf2, metalness: 1, roughness: 0.15 }),
  led: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 2.2, roughness: 0.2 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xffa31a, emissive: 0xff8a00, emissiveIntensity: 0.25, roughness: 0.3 }),
  interior: new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.9 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xf0eee9, roughness: 0.45 }),
  shirt: new THREE.MeshStandardMaterial({ color: 0x3a5a8a, roughness: 0.8 }),
  plate: null, seam: new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.7 }),
  caliper: new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 0.6, roughness: 0.4 }),
  screen: new THREE.MeshStandardMaterial({ color: 0x05070a, emissive: 0x2a6fd6, emissiveIntensity: 0.5, roughness: 0.1 }),
  wall: new THREE.MeshStandardMaterial({ color: 0x3c3c40, roughness: 0.75 }),
};
function plateMat() {
  if (MAT.plate) return MAT.plate;
  const c = document.createElement('canvas'); c.width = 256; c.height = 56; const g = c.getContext('2d');
  g.fillStyle = '#f4f4ee'; g.fillRect(0, 0, 256, 56); g.fillStyle = '#1f3f9e'; g.fillRect(0, 0, 26, 56);
  g.strokeStyle = '#222'; g.lineWidth = 3; g.strokeRect(2, 2, 252, 52);
  g.fillStyle = '#151515'; g.font = 'bold 38px "Inter", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TV · 2024', 142, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (MAT.plate = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }));
}
export function tailMat() { return new THREE.MeshPhysicalMaterial({ color: 0x8a0508, emissive: 0xff1010, emissiveIntensity: 0.6, roughness: 0.08, clearcoat: 1 }); }

// ---------------- body profile ----------------
function profile(P) {
  const h = P.L / 2;
  const w = z => { const zn = Math.min(1, Math.abs(z) / h); return P.W / 2 * Math.pow(Math.max(0, 1 - Math.pow(zn, 9)), 1 / 9); };
  const yt = z => {
    if (z > P.zA) { const u = (z - P.zA) / (h - P.zA); return lerp(P.belt - 0.015, P.hoodF, Math.pow(u, 1.7)) - 0.03 * sm((u - 0.88) / 0.12); }
    if (z < P.zC) { const u = (P.zC - z) / (h + P.zC); return lerp(P.belt, P.deckR, sm(u * 2)) - 0.07 * sm((u - 0.8) / 0.2); }
    return P.belt;
  };
  const yb = z => {
    let y = P.sill + (P.bumpF - P.sill) * sm((z - (h - 0.55)) / 0.5) + 0.06 * sm((-z - (h - 0.5)) / 0.45);
    for (const wz of P.wb) { const R = P.r + 0.075, d = Math.abs(z - wz); if (d < R) y = Math.max(y, P.r + 0.02 + Math.sqrt(R * R - d * d) * 0.98); }
    return y;
  };
  // forward/backward lean of the end faces (fascia leans back at the top, lip tucks in)
  const lean = (z, y) => {
    const zn = Math.abs(z) / h, e = sm((zn - 0.82) / 0.18);
    if (z > 0) return -e * (0.16 * Math.pow(clamp((y - 0.45) / 0.45), 2) + 0.05 * clamp((0.42 - y) / 0.12));
    return e * (0.1 * Math.pow(clamp((y - 0.62) / 0.4), 2) + 0.04 * clamp((0.42 - y) / 0.12));
  };
  return { h, w, yt, yb, lean };
}
// cross-section point j of M at a station
function sect(P, F, z, j, M) {
  const th = (j / M) * Math.PI * 2 - Math.PI / 2;           // start at bottom centre
  const c = Math.cos(th), s = Math.sin(th), n = P.n;
  const yb = F.yb(z), yt = F.yt(z), yc = (yb + yt) / 2, hh = Math.max(0.005, (yt - yb) / 2);
  const ex = Math.sign(c) * Math.pow(Math.abs(c), 2 / n), ey = Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
  const y = yc + hh * ey;
  // tumblehome: widest at ~0.62 m (shoulder), tucked at top and sill
  const k = 1 - 0.06 * Math.pow(clamp((y - 0.66) / 0.4), 2) - 0.045 * Math.pow(clamp((0.55 - y) / 0.3), 2);
  return [F.w(z) * ex * k, y];
}

// body half-width at (z, y) on the surface
function sideX(P, F, z, y) {
  const yb = F.yb(z), yt = F.yt(z), yc = (yb + yt) / 2, hh = Math.max(0.005, (yt - yb) / 2);
  const ey = clamp((y - yc) / hh, -0.999, 0.999), sn = Math.sign(ey) * Math.pow(Math.abs(ey), P.n / 2), c = Math.sqrt(Math.max(0, 1 - sn * sn));
  const k = 1 - 0.06 * Math.pow(clamp((y - 0.66) / 0.4), 2) - 0.045 * Math.pow(clamp((0.55 - y) / 0.3), 2);
  return F.w(z) * Math.pow(c, 2 / P.n) * k;
}
function loftBody(P, F) {
  const NZ = 84, M = 48, pos = [], idx = [];
  for (let i = 0; i <= NZ; i++) {
    const s = -1 + 2 * i / NZ, z = F.h * Math.sin(s * Math.PI / 2);
    for (let j = 0; j < M; j++) { const [x, y] = sect(P, F, z, j, M); pos.push(x, y, z + F.lean(z, y)); }
  }
  for (let i = 0; i < NZ; i++) for (let j = 0; j < M; j++) {
    const a = i * M + j, b = i * M + (j + 1) % M, c = (i + 1) * M + j, d = (i + 1) * M + (j + 1) % M;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// greenhouse: returns geometry with groups 0 paint, 1 glass, 2 chrome trim, 3 black (B pillar)
function loftCabin(P, F) {
  const NZ = 130, KS = 14, KT = 22;   // side points, top points
  const roofY = z => {
    if (z >= P.zR1) return lerp(P.roof, F.yt(z) - 0.005, Math.pow((z - P.zR1) / (P.zA - P.zR1), 1.12));
    if (z <= P.zR2) return lerp(P.roof - 0.01, F.yt(z) - 0.005, Math.pow((P.zR2 - z) / (P.zR2 - P.zC), 1.08));
    const u = (z - P.zR2) / (P.zR1 - P.zR2); return P.roof + 0.012 * Math.sin(u * Math.PI) - 0.01 * (1 - u);
  };
  const ring = []; const pos = [], meta = [];
  for (let i = 0; i <= NZ; i++) {
    const z = lerp(P.zC, P.zA, i / NZ), y0 = F.yt(z) - 0.012, y1 = Math.max(y0 + 0.001, roofY(z));
    const wb = F.w(z) * 0.94 * (1 - 0.045 * Math.pow(clamp((0.99 - 0.0) * 0), 2)), wt = Math.max(0.2, wb - (y1 - y0) * 0.3);
    const pts = [];
    const sideTop = Math.max(y0, y1 - 0.07);
    for (let k = 0; k <= KS; k++) { const v = k / KS; pts.push([-(wb + (wt - wb) * Math.pow(v, 1.25)), lerp(y0, sideTop, v), 'side', v]); }
    for (let k = 1; k < KT; k++) { const u = -1 + 2 * k / KT; pts.push([wt * u, Math.max(y0, y1 - 0.06 * Math.pow(Math.abs(u), 6) - 0.025 * u * u), 'top', u]); }
    for (let k = KS; k >= 0; k--) { const v = k / KS; pts.push([(wb + (wt - wb) * Math.pow(v, 1.25)), lerp(y0, sideTop, v), 'side', v]); }
    ring.push(pts.length);
    for (const p of pts) { pos.push(p[0], p[1], z); meta.push([p[2], p[3], z, p[1], y0, y1]); }
  }
  const M = ring[0];
  const zLineA = y => lerp(P.zA, P.zR1, clamp((y - F.yt(P.zA)) / (P.roof - F.yt(P.zA))));
  const zLineC = y => lerp(P.zC, P.zR2, clamp((y - F.yt(P.zC)) / (P.roof - F.yt(P.zC))));
  const groups = [[], [], [], []];
  for (let i = 0; i < NZ; i++) for (let j = 0; j < M - 1; j++) {
    const a = i * M + j, b = i * M + j + 1, c = (i + 1) * M + j, d = (i + 1) * M + j + 1;
    const m = meta[a], m2 = meta[d]; const zc = (m[2] + m2[2]) / 2, yc = (m[3] + m2[3]) / 2;
    let g = 1;
    if (m[0] === 'top' && meta[b][0] === 'top') {
      const u = Math.abs((m[1] + meta[b][1]) / 2);
      if ((zc < P.zR1 - 0.01 && zc > P.zR2 + 0.01) || u > 0.9) g = 0;
    } else {
      const yy = (meta[a][3] + meta[b][3]) / 2;
      if (yy < m[4] + 0.035) g = (zc < zLineA(yc) && zc > zLineC(yc)) ? 2 : 0;   // chrome belt trim
      else if (yy > m[5] - 0.07) g = 0;                                // window frame / roof rail
      else if (Math.abs(zc - P.zB) < 0.05) g = 3;                       // B pillar (gloss black)
    }
    groups[g].push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const all = []; groups.forEach((gr, k) => { geo.addGroup(all.length, gr.length, k); all.push(...gr); });
  geo.setIndex(all); geo.computeVertexNormals();
  // surface x of the greenhouse side at (z, y)
  const cabX = (z, y) => { const y0 = F.yt(z) - 0.012, y1 = Math.max(y0 + 0.001, roofY(z)), st = Math.max(y0, y1 - 0.07);
    const wb = F.w(z) * 0.94, wt = Math.max(0.2, wb - (y1 - y0) * 0.3), v = clamp((y - y0) / Math.max(1e-3, st - y0)); return wb + (wt - wb) * Math.pow(v, 1.25); };
  // pillar overlay strips (clean straight edges over the glass): A pillar (along windshield edge), C pillar (sedan/hatch rear)
  const strips = [];
  const strip = (zOf, w0, w1, yA, yB) => { const pos = [], idx = []; const N = 16;
    for (let k = 0; k <= N; k++) { const y = lerp(yA, yB, k / N), za = zOf(y) + w0, zb = zOf(y) + w1;
      for (const z of [za, zb]) pos.push(cabX(z, y) + 0.004, y, z); }
    for (let k = 0; k < N; k++) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g; };
  const yA0 = F.yt(P.zA) + 0.01, yTop = P.roof - 0.06;
  strips.push(strip(zLineA, -0.085, 0.004, yA0, yTop));
  strips.push(strip(zLineC, -0.004, P.cW, F.yt(P.zC) + 0.01, yTop));
  strips.push(strip(() => P.zB, -0.05, 0.05, F.yt(P.zB) + 0.035, yTop));
  return { geo, roofY, strips };
}

// ---------------- parts ----------------
function part(list, geo, key, m) { if (m) geo.applyMatrix4(m); list.push([geo, key]); }
const mtx = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
function rbox(w, h, d) { return new THREE.BoxGeometry(w, h, d, 1, 1, 1); }
// rounded-rect slab (for lenses, plates, grille frame)
function slab(w, h, d, r) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: Math.min(0.01, d / 2), bevelThickness: Math.min(0.01, d / 2), bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -d / 2); return g;
}
// front-face z of the body at (x, y) (search the loft profile)
function frontZ(F, y, x, sgn = 1) {
  let lo = 0, hi = F.h; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (F.w(m) >= Math.abs(x)) lo = m; else hi = m; }
  const z = sgn * lo; return z + F.lean(z, y);
}

// z position + tilt so a flat part sits flush on the (leaning) front / rear face
function onFace(F, x, y, hgt, sgn = 1) { const z0 = frontZ(F, y - hgt / 2, x, sgn), z1 = frontZ(F, y + hgt / 2, x, sgn); return [(z0 + z1) / 2, sgn * Math.atan2(z0 - z1, hgt) * -1]; }
function buildDetails(P, F, type, hero = false) {
  const L = [];
  const h = F.h;
  // --- chassis blockers inside wheel wells + underbody
  for (const wz of P.wb) part(L, rbox(P.W - 0.52, 0.5, P.r * 2.2), 'matte', mtx(0, P.r + 0.12, wz));
  part(L, rbox(P.W - 0.3, 0.12, P.L - 0.6), 'matte', mtx(0, P.sill + 0.04, 0));
  // --- front: headlights, grille, bumper intake, fogs, plate
  const hy = P.hoodF - 0.09, hx = P.W / 2 - 0.29;
  for (const s of [-1, 1]) {
    const [fz0, ft] = onFace(F, s * hx, hy, 0.15), fz = fz0 - 0.035, wr = s * 0.2;
    part(L, slab(0.4, 0.15, 0.05, 0.05), 'black', mtx(s * hx, hy, fz - 0.01, ft, wr));
    part(L, slab(0.36, 0.11, 0.02, 0.045), 'reflector', mtx(s * hx, hy + 0.005, fz + 0.012, ft, wr));
    part(L, rbox(0.3, 0.018, 0.02), 'led', mtx(s * hx, hy - 0.05, fz + 0.022, ft, wr));                 // LED DRL strip
    for (const k of [-1, 1]) part(L, new THREE.SphereGeometry(0.036, 14, 10), 'led', mtx(s * (hx + k * 0.085), hy + 0.012, fz + 0.022, 0, 0, 0, 1, 1, 0.45));   // projectors
    part(L, slab(0.42, 0.16, 0.06, 0.055), 'lens', mtx(s * hx, hy, fz + 0.012, ft, wr));
    part(L, rbox(0.09, 0.03, 0.03), 'amber', mtx(s * (hx + 0.17), hy - 0.03, fz + 0.01, -0.25, s * 0.45));
    // fog lights + mirrors
    const fy = P.bumpF + 0.1, ffz = frontZ(F, fy, s * (P.W / 2 - 0.24)) + 0.005;
    part(L, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 18).rotateX(Math.PI / 2), 'chrome', mtx(s * (P.W / 2 - 0.24), fy, ffz));
    const mz = P.zA - 0.14, my = P.belt + 0.09, mx = sideX(P, F, mz, P.belt - 0.02) + 0.09;
    part(L, new THREE.SphereGeometry(0.11, 18, 12), 'paint', mtx(s * (mx + 0.02), my, mz - 0.03, 0, 0, 0, 1.0, 0.5, 0.6));
    part(L, rbox(0.1, 0.04, 0.1), 'black', mtx(s * (mx - 0.06), my - 0.03, mz));
    part(L, new THREE.SphereGeometry(0.1, 14, 10), 'black', mtx(s * (mx + 0.022), my, mz - 0.085, 0, 0, 0, 0.9, 0.44, 0.1));
  }
  const gy = P.hoodF - 0.1, [gz, gt] = onFace(F, 0, gy, 0.17);
  part(L, slab(P.W * 0.42, 0.17, 0.03, 0.03), 'black', mtx(0, gy, gz - 0.008, gt));
  for (let k = 0; k < 4; k++) part(L, slab(P.W * 0.41, 0.02, 0.016, 0.008), 'chrome', mtx(0, gy + 0.06 - k * 0.042, gz + 0.008 + (0.06 - k * 0.042) * Math.tan(gt), gt));
  part(L, new THREE.TorusGeometry(0.05, 0.007, 8, 28), 'chrome', mtx(0, gy + 0.005, gz + 0.018, gt));
  const iy = P.bumpF + 0.07, [iz, it] = onFace(F, 0, iy, 0.12);
  part(L, slab(P.W * 0.62, 0.12, 0.05, 0.04), 'black', mtx(0, iy, iz, it));
  for (let k = 0; k < 2; k++) part(L, rbox(P.W * 0.58, 0.012, 0.01), 'matte', mtx(0, iy - 0.025 + k * 0.05, iz + 0.027, it));
  { const py = (P.bumpF + 0.13 + P.hoodF - 0.185) / 2, [pz, pt] = onFace(F, 0, py, 0.11); part(L, new THREE.PlaneGeometry(0.52, 0.11), 'plate', mtx(0, py, pz + 0.006, pt)); }
  // --- rear: tail lights (separate per-car material 'tail'), plate, handle chrome, exhaust
  const ty = P.deckR - 0.13, tx = P.W / 2 - 0.22;
  for (const s of [-1, 1]) {
    const tx2 = P.W / 2 - 0.27, zi = frontZ(F, ty, s * (tx2 - 0.17), -1), zo = frontZ(F, ty, s * (tx2 + 0.17), -1);
    const tyaw = -Math.atan2(s > 0 ? zo - zi : zi - zo, 0.34), tz = (zi + zo) / 2 + 0.012;   // flush with the curved rear corner
    part(L, slab(0.36, 0.14, 0.04, 0.04), 'tail', mtx(s * tx2, ty, tz, 0.1, tyaw));
    part(L, rbox(0.1, 0.035, 0.02), 'led', mtx(s * (tx2 - 0.08), ty - 0.035, tz - 0.022, 0.1, tyaw));
    { const sz = -h + 0.3, x1 = sideX(P, F, sz - 0.06, ty), x2 = sideX(P, F, sz + 0.06, ty), yaw = Math.atan2(x2 - x1, 0.12);   // side wrap follows the body curve
      part(L, slab(0.12, 0.09, 0.012, 0.025), 'tail', mtx(s * ((x1 + x2) / 2 + 0.003), ty, sz, 0, s * (Math.PI / 2 - yaw))); }
  }
  part(L, rbox(P.W * 0.36, 0.03, 0.02), 'chrome', mtx(0, ty + 0.0, frontZ(F, ty, 0, -1) - 0.008));
  part(L, new THREE.PlaneGeometry(0.52, 0.11), 'plate', mtx(0, ty - 0.18, frontZ(F, ty - 0.18, 0, -1) - 0.008, 0, Math.PI));
  part(L, new THREE.CylinderGeometry(0.035, 0.035, 0.14, 12).rotateX(Math.PI / 2), 'chrome', mtx(P.W / 2 - 0.45, P.sill + 0.04, -h + 0.05));
  // --- side: door seams (thin dark tubes following the section), handles, sill
  const seamAt = (z, y0, y1) => { const pts = []; for (let k = 0; k <= 10; k++) { const y = lerp(y0, y1, k / 10); pts.push(new THREE.Vector3(sideX(P, F, z, y) + 0.0015, y, z)); } return pts; };
  const doors = type === 'hatch' ? [P.zA - 0.08, P.zB - 0.04, P.zC + 0.32] : [P.zA - 0.1, P.zB - 0.03, P.zC + 0.12];
  for (const dz of doors) {
    const pts = seamAt(dz, F.yb(dz) + 0.05, P.belt - 0.03); if (pts.some(p => p.x < 0.3)) continue;
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.0032, 4, false);
    part(L, g, 'seam'); part(L, g.clone().scale(-1, 1, 1), 'seam');
  }
  for (const dz of [(doors[0] + doors[1]) / 2 - 0.15, (doors[1] + doors[2]) / 2 - 0.15]) {
    const pts = seamAt(dz, P.belt - 0.12, P.belt - 0.1); const x = pts[0].x;
    for (const s of [-1, 1]) part(L, slab(0.16, 0.03, 0.025, 0.012), 'chrome', mtx(s * (x + 0.006), P.belt - 0.11, dz, 0, s * Math.PI / 2));
  }
  // side rubbing strip
  // --- interior: dash, seats, steering wheel, driver (stickman: white head)
  const seatY = P.sill + 0.24, headY = P.roof - 0.27;
  part(L, rbox(P.W - 0.3, 0.16, 0.5), 'interior', mtx(0, P.belt - 0.04, P.zA - 0.2));
  for (const s of [-1, 1]) {
    part(L, rbox(0.46, 0.12, 0.48), 'interior', mtx(s * 0.37, seatY, P.zB + 0.08));
    part(L, rbox(0.44, headY - seatY - 0.2, 0.1), 'interior', mtx(s * 0.37, (seatY + headY - 0.2) / 2 + 0.02, P.zB - 0.18, -0.15));
    part(L, rbox(0.22, 0.12, 0.07), 'interior', mtx(s * 0.37, headY - 0.06, P.zB - 0.27, -0.15));
  }
  part(L, rbox(P.W - 0.4, headY - seatY - 0.15, 0.12), 'interior', mtx(0, (seatY + headY) / 2 - 0.05, Math.max(P.zC + 0.25, P.zB - 0.95), -0.18));
  part(L, new THREE.TorusGeometry(0.16, 0.017, 8, 24), 'black', mtx(0.37, P.belt + 0.04, P.zA - 0.45, -1.15));
  // driver: torso (shirt), big white head (stickman like the people outside)
  part(L, new THREE.CapsuleGeometry(0.15, headY - seatY - 0.42, 4, 10), 'shirt', mtx(0.37, (seatY + headY) / 2 - 0.08, P.zB - 0.05, -0.12));
  part(L, new THREE.SphereGeometry(0.14, 20, 14), 'skin', mtx(0.37, headY + 0.02, P.zB - 0.04, 0, 0, 0, 1, 1.06, 0.95));
  if (type === 'taxi') {
    part(L, slab(0.78, 0.2, 0.3, 0.05), 'taxiSign', mtx(0, P.roof + 0.13, -0.45, 0, Math.PI / 2, 0));
    part(L, rbox(0.5, 0.05, 0.22), 'black', mtx(0, P.roof + 0.02, -0.45));
  }
  if (type === 'suv') for (const s of [-1, 1]) part(L, rbox(0.04, 0.04, P.zA - P.zC - 0.4), 'chrome', mtx(s * 0.62, P.roof + 0.04, (P.zA + P.zC) / 2 - 0.1));
  if (hero) heroDetails(L, P, F, type);
  // merge per material key
  const by = new Map(); for (const [g, k] of L) { const g2 = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(g2.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g2.deleteAttribute(a); if (!g2.attributes.uv) g2.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g2.attributes.position.count * 2), 2)); (by.get(k) || by.set(k, []).get(k)).push(g2); }
  const out = {}; for (const [k, gs] of by) out[k] = mergeGeometries(gs, false);
  return out;
}

// ---------- extra detail for the close-up "hero" car (C3 brake shot) ----------
function heroDetails(L, P, F, type) {
  const h = F.h, tube = (pts, r, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 5, false);
  // hood + boot shut lines (panel gaps)
  const topLine = (z0, z1, xf) => { const pts = []; for (let k = 0; k <= 24; k++) { const z = lerp(z0, z1, k / 24); pts.push(new THREE.Vector3(F.w(z) * xf, F.yt(z) + 0.004, z)); } return pts; };
  for (const sx of [-1, 1]) { part(L, tube(topLine(P.zA + 0.05, h - 0.2, sx * 0.86), 0.0026), 'seam'); part(L, tube(topLine(-h + 0.28, P.zC - 0.06, sx * 0.84), 0.0026), 'seam'); }
  { const pts = []; for (let k = 0; k <= 16; k++) { const x = lerp(-0.86, 0.86, k / 16); const z = h - 0.2; pts.push(new THREE.Vector3(F.w(z) * x, F.yt(z) + 0.004, z - 0.02 * (1 - x * x))); } part(L, tube(pts, 0.0026), 'seam'); }
  { const pts = []; for (let k = 0; k <= 16; k++) { const x = lerp(-0.84, 0.84, k / 16); const z = P.zC - 0.06; pts.push(new THREE.Vector3(F.w(z) * x, F.yt(z) + 0.004, z)); } part(L, tube(pts, 0.0026), 'seam'); }
  // chrome window line trim along the belt
  for (const sx of [-1, 1]) { const pts = []; for (let k = 0; k <= 30; k++) { const z = lerp(P.zA - 0.04, P.zC + 0.12, k / 30); pts.push(new THREE.Vector3(sx * (sideX(P, F, z, P.belt - 0.006) + 0.003), P.belt - 0.006, z)); } part(L, tube(pts, 0.0065, 40), 'chrome'); }
  // wipers resting at the base of the windscreen
  for (const [x, len] of [[-0.18, 0.6], [0.34, 0.5]]) { part(L, rbox(len, 0.012, 0.022), 'black', mtx(x, P.belt + 0.035, P.zA - 0.05, -0.5, 0, 0.06)); part(L, rbox(0.04, 0.03, 0.05), 'black', mtx(x + len / 2 - 0.03, P.belt + 0.03, P.zA - 0.02)); }
  // cowl grille
  part(L, rbox(P.W * 0.8, 0.01, 0.09), 'matte', mtx(0, P.belt + 0.006, P.zA + 0.03));
  // side indicator repeaters on the front wings, fuel flap seam
  for (const sx of [-1, 1]) { const z = P.wb[0] + 0.48, y = P.belt - 0.16; part(L, slab(0.07, 0.022, 0.01, 0.008), 'amber', mtx(sx * (sideX(P, F, z, y) + 0.004), y, z, 0, sx * Math.PI / 2)); }
  { const z = P.wb[1] - 0.55, y = P.belt - 0.14, x = sideX(P, F, z, y) + 0.002; part(L, new THREE.TorusGeometry(0.085, 0.0022, 4, 30).rotateY(Math.PI / 2), 'seam', mtx(x, y, z)); }
  // shark-fin antenna, third brake light, rear diffuser, twin exhaust tips
  part(L, new THREE.SphereGeometry(0.1, 16, 10), 'black', mtx(0, P.roof + 0.005, P.zR2 + 0.12, 0, 0, 0, 0.32, 0.55, 1.1));
  part(L, rbox(0.42, 0.025, 0.02), 'tail', mtx(0, P.roof - 0.045, P.zR2 - 0.04, 0.6));
  part(L, rbox(P.W * 0.66, 0.07, 0.1), 'matte', mtx(0, P.sill + 0.02, -h + 0.12));
  for (const sx of [-1, 1]) part(L, new THREE.CylinderGeometry(0.038, 0.034, 0.1, 18, 1, true).rotateX(Math.PI / 2), 'chrome', mtx(sx * (P.W / 2 - 0.42), P.sill + 0.045, -h + 0.04, 0, 0, 0, 1.5, 1, 1));
  // honeycomb mesh in the lower intake
  { const iy = P.bumpF + 0.07, [iz, it] = onFace(F, 0, iy, 0.12); for (let r = 0; r < 3; r++) for (let c = -9; c <= 9; c++) part(L, new THREE.CylinderGeometry(0.014, 0.014, 0.012, 6).rotateX(Math.PI / 2), 'matte', mtx(c * 0.052 + (r % 2) * 0.026, iy - 0.03 + r * 0.03, iz + 0.03, it)); }
  // headlight washers, chrome strip on the bumper
  for (const sx of [-1, 1]) { const y = P.bumpF + 0.2, x = sx * (P.W / 2 - 0.3); part(L, slab(0.07, 0.03, 0.01, 0.01), 'black', mtx(x, y, frontZ(F, y, x) + 0.004)); }
  // interior: infotainment screen, instrument hood, rear-view mirror, seat belt
  part(L, slab(0.22, 0.13, 0.015, 0.012), 'screen', mtx(0, P.belt + 0.12, P.zA - 0.38, -0.25));
  part(L, rbox(0.36, 0.08, 0.16), 'interior', mtx(0.37, P.belt + 0.08, P.zA - 0.36));
  part(L, slab(0.22, 0.06, 0.02, 0.015), 'black', mtx(0, P.roof - 0.14, P.zA - 0.48, 0.2));
  part(L, rbox(0.05, 0.62, 0.012), 'black', mtx(0.37, P.sill + 0.68, P.zB + 0.06, -0.15, 0, 0.62));
}

function wheelGeo(P, hero = false) {
  const r = P.r, w = 0.215, rr = r * 0.64;
  // tyre: lathe profile (rounded sidewalls, tread)
  const pr = []; const N = 14;
  for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + Math.PI * i / N; pr.push(new THREE.Vector2((r - 0.03) + 0.03 * Math.cos(a), (w / 2) * Math.sin(a))); }
  const tyre = new THREE.LatheGeometry([new THREE.Vector2(rr + 0.005, -w / 2 + 0.01), ...pr.map(p => new THREE.Vector2(p.x, p.y)), new THREE.Vector2(rr + 0.005, w / 2 - 0.01)], 40);
  // sidewalls
  const side = new THREE.RingGeometry(rr, r - 0.025, 40, 1);
  const parts = { tire: [tyre.rotateZ(Math.PI / 2)], alloy: [], disc: [], caliper: [], chrome: [] };
  for (const s of [-1, 1]) { const g = side.clone().rotateY(s * Math.PI / 2).translate(s * (w / 2 - 0.004), 0, 0); parts.tire.push(g); }
  // rim barrel + lip
  parts.alloy.push(new THREE.CylinderGeometry(rr, rr, w - 0.03, 36, 1, true).rotateZ(Math.PI / 2));
  parts.chrome.push(new THREE.TorusGeometry(rr - 0.004, 0.009, 6, 40).rotateY(Math.PI / 2).translate(w / 2 - 0.012, 0, 0));
  // 5 twin spokes (outer face at +x)
  for (let k = 0; k < 5; k++) for (const o of [-0.13, 0.13]) {
    const sp = new THREE.BoxGeometry(0.022, rr * 0.86, 0.034); sp.translate(0, rr * 0.5, 0); sp.rotateX(k * Math.PI * 2 / 5 + o); sp.translate(w / 2 - 0.035, 0, 0); parts.alloy.push(sp);
  }
  parts.alloy.push(new THREE.CylinderGeometry(rr * 0.28, rr * 0.32, 0.05, 20).rotateZ(Math.PI / 2).translate(w / 2 - 0.035, 0, 0));
  parts.chrome.push(new THREE.CylinderGeometry(rr * 0.14, rr * 0.14, 0.02, 16).rotateZ(Math.PI / 2).translate(w / 2 - 0.006, 0, 0));
  parts.disc.push(new THREE.CylinderGeometry(rr * 0.82, rr * 0.82, 0.025, 32).rotateZ(Math.PI / 2).translate(w / 2 - 0.08, 0, 0));
  if (hero) {
    parts.seam = []; parts.wall = [];
    for (const o of [-0.06, 0, 0.06]) parts.seam.push(new THREE.TorusGeometry(r - 0.0042, 0.0045, 4, 64).rotateY(Math.PI / 2).translate(o, 0, 0));
    for (let k = 0; k < 56; k++) { const a = k / 56 * Math.PI * 2; parts.seam.push(new THREE.BoxGeometry(0.16, 0.008, 0.007).translate((k % 2 ? 0.03 : -0.03), r - 0.0062, 0).rotateX(a)); }
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + Math.PI / 5; parts.chrome.push(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 6).rotateZ(Math.PI / 2).translate(w / 2 - 0.008, Math.cos(a) * rr * 0.2, Math.sin(a) * rr * 0.2)); }
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; parts.wall.push(new THREE.BoxGeometry(0.004, 0.022, 0.04 + (k % 3) * 0.012).translate(w / 2 + 0.001, (rr + r - 0.025) / 2, 0).rotateX(a)); }
  }
  const out = {}; for (const [k, gs] of Object.entries(parts)) if (gs.length) out[k] = mergeGeometries(gs.map(g => { g = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); return g; }), false);
  out.cal = new THREE.BoxGeometry(0.05, 0.13, 0.09).translate(w / 2 - 0.1, rr * 0.55, -rr * 0.35);
  return out;
}

const cache = new Map();
function build(type, hero = false) {
  const key = type + (hero ? ':hero' : ''); if (cache.has(key)) return cache.get(key);
  const P = TYPES[type], F = profile(P);
  const body = loftBody(P, F), cab = loftCabin(P, F), det = buildDetails(P, F, type, hero), wheel = wheelGeo(P, hero);
  const mir = g => { const m = g.clone(); m.scale(-1, 1, 1); const ix = m.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } m.computeVertexNormals(); return m; };
  const both = gs => mergeGeometries(gs.flatMap(g => [g, mir(g)]).map(g => g.toNonIndexed()), false);
  const pillars = both(cab.strips.slice(0, 2)), bpill = both(cab.strips.slice(2));
  const o = { P, F, body, cab: cab.geo, det, wheel, pillars, bpill }; cache.set(key, o); return o;
}

const taxiSign = new THREE.MeshStandardMaterial({ color: 0xfafafa, emissive: 0xfff3c8, emissiveIntensity: 0.5, roughness: 0.3 });
export function makeRealCar(type, color, opts = {}) {
  const B = build(type, !!opts.hero), P = B.P;
  const car = new THREE.Group(); car.userData.type = type; car.userData.spec = { ...P, r: P.r };
  const body = new THREE.Group(); car.add(body); car.userData.body = body;
  const pm = realPaint(color), tm = tailMat(); car.userData.tail = tm;
  const add = (g, m, cast = true) => { const me = new THREE.Mesh(g, m); me.castShadow = cast; me.receiveShadow = true; body.add(me); return me; };
  add(B.body, pm);
  const cab = add(B.cab, [pm, MAT.glass, MAT.chrome, MAT.black]); cab.renderOrder = 1;
  add(B.pillars, pm).userData.k = 'pillars'; add(B.bpill, MAT.black).userData.k = 'bpill';
  for (const [k, g] of Object.entries(B.det)) {
    const m = k === 'paint' ? pm : k === 'tail' ? tm : k === 'plate' ? plateMat() : k === 'taxiSign' ? taxiSign : MAT[k];
    const me = add(g, m, !['lens', 'led', 'seam', 'interior', 'skin', 'shirt', 'screen'].includes(k)); me.userData.k = k; if (k === 'lens') me.renderOrder = 2;
    if ((k === 'skin' || k === 'shirt') && opts.noDriver) me.visible = false;
  }
  car.userData.wheels = [];
  for (const wz of P.wb) for (const sx of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(sx * (P.W / 2 - 0.13), P.r, wz); w.scale.x = sx;   // mirror so the spoke face is outside
    for (const [k, g] of Object.entries(B.wheel)) { const m = new THREE.Mesh(g, k === 'cal' ? MAT.caliper : MAT[k]); m.castShadow = k === 'tire'; m.receiveShadow = true; if (k === 'cal') { body.add(m); m.position.copy(w.position); m.scale.x = sx; } else w.add(m); }
    car.add(w); car.userData.wheels.push(w);
  }
  return car;
}
export const _dbg = { profile, frontZ, sect, sideX, loftBody };
