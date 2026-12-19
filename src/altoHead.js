// Alto's "animated feature" head, modelled on the owner's reference portrait:
// pale peach skin, sculpted soft nose / cheeks / chin, big brown eyes under heavy relaxed lids, thick dark brows,
// light stubble + smirk, and a big messy mop of black hair made of hundreds of tapered, strand-textured clumps
// (fringe falling over the forehead to the brows, flyaway spikes escaping the hood on the character's right).
// Head-local space: metres, face looks +Z, head centre at the origin (same as stylize.js).
import * as THREE from 'three';

const R = 0.2;
export const SKIN = 0xebbb9f;
export const skinMat = new THREE.MeshPhysicalMaterial({ color: SKIN, roughness: 0.56, sheen: 0.25, sheenRoughness: 0.7, sheenColor: new THREE.Color(0xc0705a), envMapIntensity: 0.5 });
const rnd = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
export const SKULL_S = new THREE.Vector3(0.96, 1.04, 0.98);
const dirOf = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

// ---------- skull: sphere + sculpted face (nose, cheeks, sockets, brow ridge, muzzle, chin) + narrower jaw ----------
export function sculpt(nx, ny, nz) {
  if (nz < -0.25) return 0;
  const az = Math.atan2(nx, nz), el = Math.asin(Math.max(-1, Math.min(1, ny)));
  const G = (a0, e0, sa, se) => Math.exp(-(((az - a0) / sa) ** 2 + ((el - e0) / se) ** 2));
  let d = 0;
  const tq = (az / 0.16) ** 2 + ((el + 0.2) / 0.135) ** 2; if (tq < 1) d += 0.032 * Math.pow(1 - tq, 1.6);   // round nose tip
  d += (0.003 + 0.01 * sm(0.12, -0.17, el)) * Math.exp(-((az / 0.08) ** 2)) * sm(0.22, 0.06, el) * sm(-0.3, -0.19, el); // bridge
  for (const s of [-1, 1]) {
    d += 0.014 * G(s * 0.135, -0.255, 0.07, 0.06);     // alae
    d += 0.013 * G(s * 0.6, -0.3, 0.3, 0.22);         // full cheeks
    d -= 0.011 * G(s * 0.5, 0.0, 0.2, 0.14);          // eye sockets
    d += 0.006 * G(s * 0.46, 0.3, 0.32, 0.08);        // brow ridge
  }
  d += 0.012 * G(0, -0.54, 0.34, 0.2);                // muzzle
  d += 0.01 * G(0, -0.9, 0.22, 0.13);                 // chin
  return d * sm(-0.25, 0.15, nz);
}
const _n = new THREE.Vector3();
export function deformPoint(v) {
  const l = v.length(); _n.copy(v).divideScalar(l);
  v.addScaledVector(_n, sculpt(_n.x, _n.y, _n.z) * l / R);
  let { x, y, z } = v; const yn = y / R;
  if (yn < 0) { const k = Math.pow(-yn, 1.4); x *= 1 - 0.22 * k; z *= 1 - 0.07 * k; if (z > 0) z += 0.012 * k * (z / R); }
  return v.set(x * SKULL_S.x, y * SKULL_S.y, z * SKULL_S.z);
}
export function deformGeo(g) {
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); deformPoint(v); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
export function skullGeo() { return deformGeo(new THREE.SphereGeometry(R, 200, 140)); }
// point on the sculpted skin (az 0 = front, + = character's left), lifted off it by `off` metres
export function surf(az, el, off = 0) { const p = deformPoint(dirOf(az, el).multiplyScalar(R)); return p.multiplyScalar(1 + off / p.length()); }
export function onSkull(az, el, r = R) { return surf(az, el, r - R); }

// ---------- eyes ----------
function eyeTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#f1ede6'; g.fillRect(0, 0, 512, 256);
  const cx = 128, cy = 128, ri = 43;                          // u = 0.25 is +Z (front) on a three.js sphere
  const rg = g.createRadialGradient(cx, cy + 4, 4, cx, cy, ri); rg.addColorStop(0, '#20110a'); rg.addColorStop(0.42, '#40261a'); rg.addColorStop(0.8, '#6a4630'); rg.addColorStop(0.93, '#3a2216'); rg.addColorStop(1, '#1c0f07');
  g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, ri, 0, Math.PI * 2); g.fill();
  for (let k = 0; k < 80; k++) { const a = k / 80 * Math.PI * 2; g.strokeStyle = `rgba(${150 + rnd(k) * 70},${95 + rnd(k + 9) * 45},45,0.22)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16); g.lineTo(cx + Math.cos(a) * (ri - 4), cy + Math.sin(a) * (ri - 4)); g.stroke(); }
  g.fillStyle = '#080504'; g.beginPath(); g.arc(cx, cy, 17, 0, Math.PI * 2); g.fill();
  // lids shade the top of the eyeball
  const sh = g.createLinearGradient(0, 60, 0, 128); sh.addColorStop(0, 'rgba(90,60,50,0.55)'); sh.addColorStop(1, 'rgba(90,60,50,0)'); g.fillStyle = sh; g.fillRect(0, 0, 512, 128);
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(cx - 11, cy - 6, 5, 4, -0.5, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const EYE = { r: 0.052, az: 0.47, el: -0.03, out: 0.42 };
export function buildEyes(head) {
  const eyeM = new THREE.MeshPhysicalMaterial({ map: eyeTex(), roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.45 });
  const lidM = skinMat, lashM = new THREE.MeshStandardMaterial({ color: 0x140d0a, roughness: 0.6 });
  const creaseM = new THREE.MeshStandardMaterial({ color: 0xcf9d84, roughness: 0.7 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const S = surf(s * EYE.az, EYE.el); const pos = S.clone().multiplyScalar((S.length() - EYE.r * (1 - EYE.out)) / S.length());
    const g = new THREE.Group(); g.position.copy(pos); head.add(g);
    const ball = mesh(new THREE.SphereGeometry(EYE.r, 48, 32), eyeM, false); g.add(ball);
    const lids = new THREE.Group(); lids.rotation.set(0, s * 0.32, -s * 0.05, 'YXZ'); g.add(lids);
    const rl = EYE.r * 1.06;
    const up = new THREE.Group(); lids.add(up);
    up.add(mesh(new THREE.SphereGeometry(rl, 48, 18, 0, Math.PI * 2, 0, Math.PI / 2), lidM));
    const lash = mesh(new THREE.TorusGeometry(rl * 1.0, 0.0042, 8, 48, Math.PI), lashM, false); lash.rotation.x = Math.PI / 2; lash.scale.set(1, 1, 0.75); up.add(lash);
    const wing = mesh(new THREE.ConeGeometry(0.0042, 0.016, 8), lashM, false); wing.position.set(s * rl * 0.98, 0, -0.004); wing.rotation.set(0, 0, s * (Math.PI / 2 + 0.35)); up.add(wing);
    const crease = mesh(new THREE.TorusGeometry(rl * 1.012, 0.0017, 6, 40, Math.PI * 0.84), creaseM, false); crease.rotation.set(Math.PI / 2 - 0.62, 0, Math.PI * 0.08); up.add(crease);
    const lo = new THREE.Group(); lids.add(lo);
    lo.add(mesh(new THREE.SphereGeometry(rl * 0.995, 48, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidM));
    const ll = mesh(new THREE.TorusGeometry(rl * 0.998, 0.0017, 6, 40, Math.PI), new THREE.MeshStandardMaterial({ color: 0x9a6a58, roughness: 0.7 }), false); ll.rotation.x = Math.PI / 2; lo.add(ll);
    eyes.push({ s, g, ball, up, lo });
  }
  return eyes;
}

// ---------- brows, ears ----------
export function buildFeatures(head) {
  const browM = new THREE.MeshStandardMaterial({ color: 0x241913, roughness: 0.85 });
  const brows = [];
  for (const s of [-1, 1]) {
    const b = new THREE.Group(); head.add(b);
    const pts = []; for (let k = 0; k <= 8; k++) { const u = k / 8; pts.push(surf(s * (0.13 + 0.6 * u), 0.33 + 0.04 * Math.sin(u * Math.PI) - 0.045 * u, 0.004)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tg = new THREE.TubeGeometry(curve, 24, 0.011, 8, false); const p = tg.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)); const t = Math.floor(i / 9) / 24; const c = curve.getPoint(Math.min(1, t)); const d = v.sub(c); const k = (0.72 + 0.28 * Math.sin(Math.min(1, t * 3) * Math.PI / 2)) * (1 - 0.8 * Math.pow(t, 2.5)); const n = c.clone().normalize(); const dn = n.multiplyScalar(d.dot(n)); d.sub(dn).multiplyScalar(k).add(dn.multiplyScalar(0.4 * k)); p.setXYZ(i, c.x + d.x, c.y + d.y, c.z + d.z); }
    tg.computeVertexNormals(); b.add(mesh(tg, browM, false));
    b.userData.s = s; brows.push(b);
  }
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(R * 0.2, 18, 14), skinMat); e.scale.set(0.42, 1.05, 0.7); e.position.copy(surf(s * 1.5, -0.1, -0.006)); head.add(e); }
  return { brows };
}

// ---------- hair ----------
// strand texture: fine dark strands with warm brown highlights; tips of each column end at a random length (alpha) so
// clump ends split into strands. bulk variant has no alpha.
function strandTex(alpha) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#382b23'; g.fillRect(0, 0, 256, 512);
  for (let k = 0; k < 520; k++) {
    const x = rnd(k * 1.3) * 256, r = rnd(k + 0.7);
    const col = r < 0.4 ? `rgba(10,8,6,0.7)` : r < 0.8 ? `rgba(70,54,42,0.7)` : `rgba(165,140,118,0.6)`;
    g.strokeStyle = col; g.lineWidth = 0.5 + rnd(k + 4) * 1.5; g.beginPath(); g.moveTo(x, 0);
    g.bezierCurveTo(x + (rnd(k + 2) - 0.5) * 10, 170, x + (rnd(k + 3) - 0.5) * 10, 340, x + (rnd(k + 5) - 0.5) * 6, 512); g.stroke();
  }
  if (alpha) for (let x = 0; x < 256; x += 2) { const end = 0.9 + 0.1 * Math.pow(rnd(x * 0.37 + 9), 0.5); g.clearRect(x, 0, 2, (1 - end) * 512); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t;
}
// one clump: flat, pointed blade along a curve (crescent cross-section, convex side out), vertex-colour AO at the root
// and on the underside. `out(u, c)` gives the clump's outward direction (default: away from the head centre).
function lockGeo(pts, w, th, { N = 20, M = 10, shade = 1, ao = 0.45, out = null, root = 0.75 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts), pos = [], uv = [], col = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, c = curve.getPoint(u), tan = curve.getTangent(u), o = (out ? out(u, c) : c).clone().normalize();
    const side = new THREE.Vector3().crossVectors(tan, o).normalize(), nrm = new THREE.Vector3().crossVectors(side, tan).normalize();
    const taper = Math.pow(1 - Math.pow(u, 2.2), 0.9) * (root + (1 - root) * Math.sin(Math.min(1, u * 2.5) * Math.PI / 2)), ww = w * taper + 0.0005, tt = th * taper + 0.0004;
    const a0 = ao + (1 - ao) * sm(0, 0.55, u);
    for (let j = 0; j < M; j++) {
      const a = j / M * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), top = sa > 0;
      // crescent: edges curl slightly toward the head, convex top
      const p = c.clone().addScaledVector(side, ca * ww).addScaledVector(nrm, (top ? sa * tt : sa * tt * 0.35) - 0.35 * tt * ca * ca);
      pos.push(p.x, p.y, p.z); uv.push(j / M * 2, u);
      const k = a0 * shade * (top ? 1 : 0.6) * (1 - 0.18 * ca * ca); col.push(k, k, k);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// hair volume: radius factor (x skull) of the hair mass, and the hairline elevation per azimuth
export function hairR(az, el) {
  const side = 0.55 + 0.45 * Math.abs(Math.sin(az));
  return 1.09 + 0.12 * Math.pow(Math.max(0, Math.sin(el)), 1.5) + 0.19 * side * Math.exp(-(((el - 0.68) / 0.5) ** 2)) + 0.008 * Math.sin(az * 5 + el * 3) * Math.sin(el * 4 - az * 2);
}
function hairline(az) { const a = Math.abs(az); return 0.52 - 0.5 * sm(0.35, 1.3, a) - 0.6 * sm(1.4, 2.7, a); }
const HP = (az, el, k) => new THREE.Vector3(Math.sin(az) * Math.cos(el) * R * SKULL_S.x * k, Math.sin(el) * R * SKULL_S.y * k, Math.cos(az) * Math.cos(el) * R * SKULL_S.z * k);
// radius factor of the hair surface at (az, el): full volume up top, hugging the skin below the hairline
function kAt(az, el) { const hl = hairline(az); return 1.07 + (hairR(az, el) - 1.07) * sm(hl - 0.15, hl + 0.35, el); }

export function buildHair(head, mergeGeometries) {
  const mk = alpha => new THREE.MeshPhysicalMaterial({
    map: strandTex(alpha), vertexColors: true, roughness: 0.4, sheen: 0.45, sheenRoughness: 0.45, sheenColor: new THREE.Color(0x6a5040),
    specularIntensity: 0.7, specularColor: new THREE.Color(0xb08868), anisotropy: 0.6, envMapIntensity: 0.3, side: THREE.DoubleSide, alphaTest: alpha ? 0.5 : 0,
  });
  const lockM = mk(true), bulkM = mk(false);
  // bulk: the hair mass under the clumps (so no scalp shows through), cut at the hairline
  {
    const g = new THREE.SphereGeometry(1, 120, 80), p = g.attributes.position, uvA = g.attributes.uv, colA = [], keep = [];
    for (let i = 0; i < p.count; i++) {
      const az = Math.atan2(p.getX(i), p.getZ(i)), el = Math.asin(Math.max(-1, Math.min(1, p.getY(i)))), hl = hairline(az);
      const k = 1.0 + (hairR(az, el) * 0.975 - 1.0) * sm(hl - 0.05, hl + 0.3, el), v = HP(az, el, k);
      p.setXYZ(i, v.x, v.y, v.z); uvA.setXY(i, uvA.getX(i) * 14, uvA.getY(i) * 1.6); keep.push(el > hl - 0.04);
      const c = 0.35 + 0.25 * sm(hl, hl + 0.6, el); colA.push(c, c, c);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3));
    const ix = g.index.array, nx = [];
    for (let t = 0; t < ix.length; t += 3) if (keep[ix[t]] && keep[ix[t + 1]] && keep[ix[t + 2]]) nx.push(ix[t], ix[t + 1], ix[t + 2]);
    g.setIndex(nx); g.computeVertexNormals();
    head.add(mesh(g, bulkM));
  }
  const locks = [];
  // a clump that splits into `subs` pointed tips over its last third; path = [{az, el, k}]
  const clump = (path, w, th, subs, seed, opt = {}) => {
    const n = path.length;
    for (let s = 0; s < subs; s++) {
      const off = subs > 1 ? (s / (subs - 1) - 0.5) : 0, cut = s === Math.floor(subs / 2) ? 1 : 1 - 0.22 * rnd(seed + s * 7);
      const m = Math.max(4, Math.round(n * cut)), P = [];
      for (let i = 0; i < m; i++) {
        const u = i / (n - 1), q = path[i], spread = off * w * (0.45 + 1.1 * sm(0.5, 1, u)) / (R * q.k * Math.max(0.3, Math.cos(q.el)));
        P.push(HP(q.az + spread, q.el + (rnd(seed + s * 3 + 1) - 0.5) * 0.04 * sm(0.5, 1, u), q.k + 0.004 * s));
      }
      locks.push(lockGeo(P, w * (subs > 1 ? 0.6 : 1), th * (subs > 1 ? 0.8 : 1), { shade: (opt.shade || 1) * (0.85 + 0.15 * rnd(seed + s)), ...opt }));
    }
  };
  // flow field: away from the crown whorl (back-top), with gravity; the fringe fans out from just left of centre
  const W = dirOf(Math.PI, 0.7);
  const flow = (p, grav, fan) => {
    const t = p.clone().sub(W); t.addScaledVector(p, -t.dot(p)); t.normalize();
    const dn = new THREE.Vector3(0, -1, 0); dn.addScaledVector(p, -dn.dot(p));
    const az = Math.atan2(p.x, p.z), sx = fan * (-0.75 * (1 - sm(-0.05, 0.4, az)) + 0.45 * sm(-0.05, 0.4, az)) * sm(0.1, 0.7, p.z) * sm(0.9, 0.35, p.y);
    const sw = new THREE.Vector3(1, 0, 0); sw.addScaledVector(p, -sw.dot(p));
    return t.addScaledVector(dn, grav).addScaledVector(sw, sx).normalize();
  };
  const march = (az0, el0, tipEl, maxLen, gravK, fan, seed) => {
    let p = dirOf(az0, el0); const path = []; let len = 0; const ds = 0.011;
    const lift = 0.015 + 0.035 * rnd(seed), kj = (rnd(seed + 1) - 0.5) * 0.03, flick = 0.02 + 0.05 * rnd(seed + 2);
    for (let s = 0; s < 50; s++) {
      const az = Math.atan2(p.x, p.z), el = Math.asin(p.y);
      path.push({ az, el, k: 0 });
      if (el < tipEl || len > maxLen) break;
      p.addScaledVector(flow(p, gravK * (0.3 + 1.1 * sm(0.75, 0.25, el)), fan), ds / R).normalize(); len += ds;
    }
    const n = path.length;
    path.forEach((q, i) => { const u = i / Math.max(1, n - 1); q.k = kAt(q.az, q.el) + kj + lift * Math.sin(Math.min(1, u * 1.2) * Math.PI) + flick * Math.pow(u, 3); });
    return path;
  };
  // 1) scalp clumps: roots spread over the hair area (golden-angle spiral), marched along the flow
  const NR = 130;
  for (let i = 0; i < NR; i++) {
    const y = 1 - (i + 0.5) / NR * 1.2, rr = Math.sqrt(Math.max(0, 1 - y * y)), ph = i * 2.39996 + rnd(i) * 0.3;
    const p = new THREE.Vector3(Math.cos(ph) * rr, y, Math.sin(ph) * rr).normalize();
    const az0 = Math.atan2(p.x, p.z), el0 = Math.asin(p.y), hl = hairline(az0);
    if (el0 < hl + 0.1) continue;
    const front = sm(0.25, 0.85, Math.cos(az0)), fr = rnd(i + 3);
    const tipEl = front > 0.4 ? 0.5 - 0.1 * fr + 0.05 * sm(0.5, 1.1, Math.abs(az0)) : Math.max(-0.6, hl - 0.08 - 0.25 * fr);
    const path = march(az0, el0, tipEl, 0.09 + 0.1 * rnd(i + 5) + 0.08 * front, 1, 1, i * 13 + 1);
    if (path.length < 4) continue;
    const w = 0.042 + 0.03 * rnd(i + 13);
    clump(path, w, w * (0.2 + 0.06 * rnd(i + 17)), 1 + Math.floor(rnd(i + 19) * 2), i * 31 + 7);
  }
  // 2) fringe: broad pointed clumps from the top over the forehead, very different lengths (one to between the eyes),
  //    fanning out toward the temples, the character's right side sweeping further
  for (let i = 0; i < 13; i++) {
    const t = (i + 0.5) / 13, az = -0.95 + 1.9 * t + (rnd(i + 90) - 0.5) * 0.08, r1 = rnd(i + 92);
    const tip = 0.42 - 0.3 * r1 * r1 + 0.1 * sm(0.55, 1.0, Math.abs(az)) - (i === 6 ? 0.22 : 0) - (i === 4 ? 0.1 : 0) + (i === 8 ? 0.06 : 0);
    const path = march(az * 0.6, 1.05, tip, 0.26, 0.8, 1.1, i * 17 + 400);
    if (path.length < 4) continue;
    path.forEach((q, j) => { const u = j / (path.length - 1); q.k += 0.035 * Math.sin(u * Math.PI) - 0.012 * u + 0.004 * (i % 3); });
    const w = 0.055 + 0.02 * rnd(i + 95);
    clump(path, w, w * 0.2, 1 + Math.floor(rnd(i + 96) * 2.4), i * 23 + 900, { shade: 1.05 });
  }
  // 3) hair swept out sideways on the character's right (image left): layered clumps flying past the hood rim,
  //    tips curling up; a few tufts sticking up on top and one out on the other side
  const sweep = (az0, el0, len, w, seed, dir = -1, up = 0.12) => {
    let p = dirOf(az0, el0); const path = []; const n = 12;
    for (let s = 0; s <= n; s++) {
      const u = s / n, az = Math.atan2(p.x, p.z), el = Math.asin(p.y);
      path.push({ az, el: el + up * u * u * u, k: kAt(az, el) - 0.02 + 0.05 * u + (0.2 + 0.15 * rnd(seed)) * u * u });
      const sx = new THREE.Vector3(dir, 0, 0); sx.addScaledVector(p, -sx.dot(p));
      const dn = new THREE.Vector3(0, -1, 0); dn.addScaledVector(p, -dn.dot(p));
      p.addScaledVector(sx.normalize().addScaledVector(dn, 0.25 + 0.2 * rnd(seed + 1)).normalize(), len / n / R).normalize();
    }
    clump(path, w, w * 0.2, 2 + Math.floor(rnd(seed + 2) * 2), seed * 7 + 3, { shade: 1.0 });
  };
  [[-0.55, 0.98, 0.15, 0.05], [-0.7, 0.8, 0.17, 0.055], [-0.75, 0.6, 0.16, 0.05], [-0.85, 0.42, 0.13, 0.045], [-0.6, 1.15, 0.12, 0.045], [-0.95, 0.25, 0.09, 0.04], [-0.45, 0.72, 0.13, 0.045]]
    .forEach(([a, e, l, w], i) => sweep(a, e, l, w, 600 + i));
  [[-0.2, 1.25, 0.08, 0.04], [0.1, 1.3, 0.07, 0.035]].forEach(([a, e, l, w], i) => sweep(a, e, l, w, 700 + i, -1, 0.35));
  sweep(0.75, 0.85, 0.08, 0.035, 720, 1, 0.1);
  // 4) a few stray fine strands for a messy silhouette
  for (let i = 0; i < 0; i++) {
    const az = (rnd(i + 200) - 0.55) * 3.0, el = 0.45 + rnd(i + 201) * 0.9; if (el < hairline(az) + 0.15) continue;
    const k0 = kAt(az, el) + 0.02, d = 0.04 + 0.05 * rnd(i + 202), a2 = az + (rnd(i + 203) - 0.5) * 0.5 - 0.15, e2 = el - 0.15 - 0.3 * rnd(i + 204);
    locks.push(lockGeo([HP(az, el, k0), HP((az + a2) / 2, (el + e2) / 2, k0 + d * 0.5), HP(a2, e2, k0 + d * (0.6 + 0.5 * rnd(i + 205)))], 0.0028, 0.0016, { N: 10, M: 5, ao: 0.5, shade: 0.5 }));
  }
  const hair = mesh(mergeGeometries(locks), lockM); hair.receiveShadow = false; head.add(hair);
  return hair;
}

// ---------- rig update: lids, gaze, brows ----------
export function updateRig(rig, st) {
  const lid = Math.min(1, Math.max(-0.2, st.lid));
  for (const e of rig.eyes) {
    e.up.rotation.x = -0.72 + lid * 1.3;                      // 0.42 (Alto's relaxed default) -> lid edge across the top of the iris, 1 -> closed
    e.lo.rotation.x = 0.5 - 0.22 * (st.squint || 0);
    e.ball.rotation.set(-(st.lookY || 0) * 0.32, (st.lookX || 0) * 0.4, 0);
  }
  for (const b of rig.brows) {
    const s = b.userData.s, up = (st.brows || 0) * 0.014 + (st.browsOut || 0) * 0.004 - (st.frown || 0) * 0.006;
    b.position.set(0, up, 0); b.rotation.set(0, 0, s * ((st.frown || 0) * 0.16 - (st.sad || 0) * 0.14 - (st.brows || 0) * 0.04));
  }
}

// mouth + stubble + soft shading, drawn on the face decal (transparent) over the skin.
// decal patch (stylize.js): x = (az / (0.62*PI) + 0.5) * 256, el = 0.2*PI - y/256 * 0.5*PI
const DY = el => (0.2 * Math.PI - el) / (0.5 * Math.PI) * 256, DX = az => (az / (0.62 * Math.PI) + 0.5) * 256;
export function drawMouth(g, st, FW, FH) {
  g.clearRect(0, 0, FW, FH);
  if (!g._base) {
    const c = document.createElement('canvas'); c.width = FW; c.height = FH; const s = c.getContext('2d');
    // shade under the fringe (hairline AO)
    const ao = s.createLinearGradient(0, 0, 0, DY(0.18)); ao.addColorStop(0, 'rgba(90,50,40,0.5)'); ao.addColorStop(1, 'rgba(90,50,40,0)'); s.fillStyle = ao; s.fillRect(0, 0, FW, DY(0.18));
    // warm cheeks
    for (const sd of [-1, 1]) { const x = DX(sd * 0.55), y = DY(-0.3); const cg = s.createRadialGradient(x, y, 2, x, y, 30); cg.addColorStop(0, 'rgba(225,120,105,0.2)'); cg.addColorStop(1, 'rgba(225,120,105,0)'); s.fillStyle = cg; s.fillRect(x - 32, y - 32, 64, 64); }
    // nostrils + shadow under the nose
    const ny = DY(-0.3);
    const ns = s.createRadialGradient(128, ny, 2, 128, ny, 20); ns.addColorStop(0, 'rgba(140,80,65,0.3)'); ns.addColorStop(1, 'rgba(140,80,65,0)'); s.fillStyle = ns; s.fillRect(100, ny - 20, 56, 40);
    for (const sd of [-1, 1]) { s.fillStyle = 'rgba(95,50,42,0.55)'; s.beginPath(); s.ellipse(128 + sd * 7, ny - 4, 3.2, 1.8, sd * 0.4, 0, Math.PI * 2); s.fill(); }
    // stubble: moustache line, around the mouth, chin (goatee) and lightly along the jaw
    const my = DY(-0.56);
    for (let k = 0; k < 4200; k++) {
      const x = 128 + (rnd(k) - 0.5) * 220, y = ny + 2 + rnd(k + 0.5) * (256 - ny); const dx = (x - 128) / 95, dy = (y - (my + 22)) / 48;
      const lip = y > ny + 4 && y < my - 4 && Math.abs(x - 128) < 32 - (y - ny) * 0.2;
      const chin = Math.abs(x - 128) < 30 && y > my + 7, jaw = dx * dx + dy * dy < 1 && y > my - 8;
      if (!(lip || chin || jaw)) continue;
      const a = (lip || chin ? 0.2 : 0.1) + 0.1 * rnd(k + 2); s.fillStyle = `rgba(62,42,32,${a})`; s.fillRect(x, y, 1.4, 1.4);
    }
    g._base = c;
  }
  g.drawImage(g._base, 0, 0);
  const my = DY(-0.56), open = Math.min(1, st.open || 0), smile = st.smile || 0, sad = st.sad || 0, smirk = st.smirk || 0;
  const hw = 29 + (st.mw || 0) * 7 + smile * 4 - (st.round || 0) * 9;
  if (open > 0.06) {
    const h = 3 + open * 22;
    g.fillStyle = '#4a1c1c'; g.strokeStyle = '#8a4a40'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(128 - hw, my - smile * 3); g.quadraticCurveTo(128, my - h * 0.3 - smile * 2, 128 + hw, my - smile * 3 - smirk * 4);
    g.quadraticCurveTo(128, my + h + smile * 3, 128 - hw, my - smile * 3); g.closePath(); g.fill(); g.stroke();
    if (open > 0.25) { g.fillStyle = '#f2ede6'; g.fillRect(128 - hw * 0.55, my - h * 0.12 - smile * 2, hw * 1.1, Math.min(5, h * 0.22)); }
  } else {
    const c = (smile - sad) * 8;
    g.strokeStyle = 'rgba(122,66,56,0.95)'; g.lineWidth = 2.8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(128 - hw, my - c * 0.3 + 1); g.quadraticCurveTo(128 + 4, my + c * 0.6 + 1, 128 + hw + smirk * 3, my - c * 0.4 - smirk * 8); g.stroke();
    g.strokeStyle = 'rgba(190,120,105,0.3)'; g.lineWidth = 3; g.beginPath(); g.moveTo(128 - 11, my + 8); g.quadraticCurveTo(128, my + 11, 128 + 11, my + 8); g.stroke();   // lower lip
  }
}

// ---------- white wired earbuds (in the ears, cords down beside the jaw and out over the chest, joined at a splitter) ----------
export function buildEarbuds(head) {
  const wm = new THREE.MeshPhysicalMaterial({ color: 0xf2f2f0, roughness: 0.32, clearcoat: 0.4, envMapIntensity: 0.45 });
  const g = new THREE.Group(); head.add(g);
  const join = new THREE.Vector3(0.01, -0.5, 0.15);
  for (const s of [-1, 1]) {
    const b = surf(s * 1.3, -0.12, 0.012);
    const bud = mesh(new THREE.SphereGeometry(0.013, 18, 14), wm); bud.scale.set(0.8, 1, 1); bud.position.copy(b); g.add(bud);
    const stem = mesh(new THREE.CylinderGeometry(0.0042, 0.005, 0.03, 10), wm); stem.position.copy(b).add(new THREE.Vector3(0, -0.02, 0.004)); stem.rotation.x = -0.12; g.add(stem);
    const c = new THREE.CatmullRomCurve3([
      b.clone().add(new THREE.Vector3(0, -0.035, 0.006)), surf(s * 1.15, -0.5, 0.018), new THREE.Vector3(s * 0.12, -0.29, 0.1),
      new THREE.Vector3(s * 0.075, -0.41, 0.145), join.clone().add(new THREE.Vector3(s * 0.004, 0.012, 0))]);
    g.add(mesh(new THREE.TubeGeometry(c, 48, 0.0021, 6, false), wm));
  }
  const sp = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.016, 10), wm); sp.position.copy(join); g.add(sp);
  const tail = new THREE.CatmullRomCurve3([join.clone(), join.clone().add(new THREE.Vector3(0.01, -0.1, 0.01)), join.clone().add(new THREE.Vector3(0.03, -0.2, 0.0))]);
  g.add(mesh(new THREE.TubeGeometry(tail, 20, 0.0023, 6, false), wm));
  return g;
}
