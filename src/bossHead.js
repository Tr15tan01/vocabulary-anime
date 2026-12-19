// The businessman's sculpted vinyl head, modelled on the owner's reference portrait:
// big round matte off-white head (NO sheen / glow), wide lower face, heavy-lidded glossy black eyes with puffy bags,
// thick flat charcoal brows, small soft nose, carved forehead wrinkles / crow's feet / smile folds, bushy
// salt-and-pepper moustache over a thin smile line, sculpted ears, and voluminous swept-back hair:
// charcoal on top with silver-grey temples, a wave rising from the forehead and flicking back to the character's right.
// Head-local space: metres, face looks +Z, head centre at the origin (same as stylize.js).
import * as THREE from 'three';

const R = 0.2;
export const HEAD_COL = 0xe2ded6;   // same matte off-white as the other toy heads (CLAUDE.md: no white glow on faces)
export const headMat = new THREE.MeshStandardMaterial({ color: HEAD_COL, roughness: 0.72, envMapIntensity: 0.3 });
const rnd = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
export const SKULL_S = new THREE.Vector3(1.0, 1.02, 0.97);
const dirOf = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

// ---------- skull ----------
export function sculpt(nx, ny, nz) {
  if (nz < -0.3) return 0;
  const az = Math.atan2(nx, nz), el = Math.asin(Math.max(-1, Math.min(1, ny)));
  const G = (a0, e0, sa, se) => Math.exp(-(((az - a0) / sa) ** 2 + ((el - e0) / se) ** 2));
  let d = 0;
  d += 0.013 * G(0, -0.33, 0.12, 0.1);                       // small soft nose
  d += 0.004 * G(0, -0.2, 0.06, 0.12);                       // faint bridge
  for (const s of [-1, 1]) {
    d += 0.016 * G(s * 0.58, -0.45, 0.3, 0.24);              // full lower cheeks / jowls
    d -= 0.009 * G(s * 0.45, -0.09, 0.2, 0.13);              // eye sockets
    d += 0.0065 * G(s * 0.45, -0.27, 0.17, 0.055);           // puffy bags under the eyes
    d += 0.007 * G(s * 0.42, 0.2, 0.32, 0.08);               // brow ridge
    d -= 0.0035 * G(s * 0.33, -0.55, 0.05, 0.16) * sm(-0.8, -0.4, el);   // smile folds
  }
  d += 0.012 * G(0, -0.52, 0.4, 0.14);                      // moustache / upper-lip muzzle
  d += 0.006 * G(0, -0.92, 0.3, 0.14);                      // chin
  for (const e0 of [0.56, 0.64, 0.72]) d -= 0.0011 * Math.exp(-(((el - e0 - 0.03 * Math.sin(az * 4)) / 0.018) ** 2)) * sm(0.5, 0.15, Math.abs(az));   // forehead wrinkles
  return d * sm(-0.3, 0.15, nz);
}
const _n = new THREE.Vector3();
export function deformPoint(v) {
  const l = v.length(); _n.copy(v).divideScalar(l);
  v.addScaledVector(_n, sculpt(_n.x, _n.y, _n.z) * l / R);
  let { x, y, z } = v; const yn = y / R;
  if (yn < 0) { const k = Math.pow(-yn, 1.6); x *= 1 - 0.07 * k; y *= 1 + 0.1 * k; if (z > 0) z += 0.022 * k * (z / R); }
  return v.set(x * SKULL_S.x, y * SKULL_S.y, z * SKULL_S.z);
}
export function deformGeo(g) {
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); deformPoint(v); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
export function skullGeo() { return deformGeo(new THREE.SphereGeometry(R, 220, 200)); }
export function surf(az, el, off = 0) { const p = deformPoint(dirOf(az, el).multiplyScalar(R)); return p.multiplyScalar(1 + off / p.length()); }

// ---------- eyes: glossy black irises under heavy lids ----------
function eyeTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#ecebe6'; g.fillRect(0, 0, 512, 256);
  const cx = 128, cy = 128, ri = 44;
  const rg = g.createRadialGradient(cx, cy + 6, 4, cx, cy, ri); rg.addColorStop(0, '#0b0a0a'); rg.addColorStop(0.75, '#1d1b1a'); rg.addColorStop(0.95, '#2e2a28'); rg.addColorStop(1, '#121010');
  g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, ri, 0, Math.PI * 2); g.fill();
  const sh = g.createLinearGradient(0, 56, 0, 128); sh.addColorStop(0, 'rgba(80,76,72,0.55)'); sh.addColorStop(1, 'rgba(80,76,72,0)'); g.fillStyle = sh; g.fillRect(0, 0, 512, 128);
  g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(cx - 13, cy - 4, 4.5, 3.5, -0.5, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const EYE = { r: 0.049, az: 0.45, el: -0.1, out: 0.4 };
export function buildEyes(head) {
  const eyeM = new THREE.MeshPhysicalMaterial({ map: eyeTex(), roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 0.4 });
  const lashM = new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 0.6 });
  const creaseM = new THREE.MeshStandardMaterial({ color: 0xb9b5ad, roughness: 0.8 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const S = surf(s * EYE.az, EYE.el); const pos = S.clone().multiplyScalar((S.length() - EYE.r * (1 - EYE.out)) / S.length());
    const g = new THREE.Group(); g.position.copy(pos); head.add(g);
    const ball = mesh(new THREE.SphereGeometry(EYE.r, 48, 32), eyeM, false); g.add(ball);
    const lids = new THREE.Group(); lids.rotation.set(0, s * 0.3, s * 0.06, 'YXZ'); g.add(lids);   // outer corners droop a touch
    const rl = EYE.r * 1.07;
    const up = new THREE.Group(); lids.add(up);
    up.add(mesh(new THREE.SphereGeometry(rl, 48, 18, 0, Math.PI * 2, 0, Math.PI / 2), headMat));
    const lash = mesh(new THREE.TorusGeometry(rl, 0.0045, 8, 48, Math.PI), lashM, false); lash.rotation.x = Math.PI / 2; lash.scale.set(1.02, 1, 0.7); up.add(lash);
    const crease = mesh(new THREE.TorusGeometry(rl * 1.012, 0.0016, 6, 40, Math.PI * 0.8), creaseM, false); crease.rotation.set(Math.PI / 2 - 0.66, 0, Math.PI * 0.1); up.add(crease);
    const lo = new THREE.Group(); lids.add(lo);
    lo.add(mesh(new THREE.SphereGeometry(rl * 0.995, 48, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), headMat));
    const ll = mesh(new THREE.TorusGeometry(rl * 1.0, 0.0018, 6, 40, Math.PI), creaseM, false); ll.rotation.x = Math.PI / 2; lo.add(ll);
    eyes.push({ s, g, ball, up, lo });
  }
  return eyes;
}

// ---------- strand-textured clumps (hair, moustache) ----------
function strandTex(base, cols) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 512);
  for (let k = 0; k < 560; k++) {
    const x = rnd(k * 1.3) * 256, r = rnd(k + 0.7); let col = cols[cols.length - 1][1];
    for (const [p, cc] of cols) if (r < p) { col = cc; break; }
    g.strokeStyle = col; g.lineWidth = 0.5 + rnd(k + 4) * 1.6; g.beginPath(); g.moveTo(x, 0);
    g.bezierCurveTo(x + (rnd(k + 2) - 0.5) * 10, 170, x + (rnd(k + 3) - 0.5) * 10, 340, x + (rnd(k + 5) - 0.5) * 6, 512); g.stroke();
  }
  for (let x = 0; x < 256; x += 2) { const end = 0.9 + 0.1 * Math.pow(rnd(x * 0.37 + 9), 0.5); g.clearRect(x, 0, 2, (1 - end) * 512); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t;
}
// flat pointed clump along a curve; vertex colour = tone (grey level per clump / along the clump) x AO
function lockGeo(pts, w, th, { N = 20, M = 10, tone = () => 1, ao = 0.5, out = null, root = 0.8 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts), pos = [], uv = [], col = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, c = curve.getPoint(u), tan = curve.getTangent(u), o = (out ? out(u, c) : c).clone().normalize();
    const side = new THREE.Vector3().crossVectors(tan, o).normalize(), nrm = new THREE.Vector3().crossVectors(side, tan).normalize();
    const taper = Math.pow(1 - Math.pow(u, 2.2), 0.9) * (root + (1 - root) * Math.sin(Math.min(1, u * 3) * Math.PI / 2)), ww = w * taper + 0.0005, tt = th * taper + 0.0004;
    const a0 = (ao + (1 - ao) * sm(0, 0.35, u)) * tone(u, c);
    for (let j = 0; j < M; j++) {
      const a = j / M * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), top = sa > 0;
      const p = c.clone().addScaledVector(side, ca * ww).addScaledVector(nrm, (top ? sa * tt : sa * tt * 0.35) - 0.35 * tt * ca * ca);
      pos.push(p.x, p.y, p.z); uv.push(j / M * 2, u);
      const k = a0 * (top ? 1 : 0.6) * (1 - 0.15 * ca * ca); col.push(k, k, k);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const hairMat = tex => new THREE.MeshPhysicalMaterial({ map: tex, vertexColors: true, roughness: 0.5, sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x5a5856),
  specularIntensity: 0.5, specularColor: new THREE.Color(0x8a8784), envMapIntensity: 0.12, side: THREE.DoubleSide, alphaTest: 0.5 });

// ---------- brows, ears, moustache ----------
export function buildFeatures(head, mergeGeometries) {
  const browM = new THREE.MeshStandardMaterial({ color: 0x2e2c2b, roughness: 0.85 });
  const brows = [];
  for (const s of [-1, 1]) {
    const b = new THREE.Group(); head.add(b);
    const pts = []; for (let k = 0; k <= 8; k++) { const u = k / 8; pts.push(surf(s * (0.1 + 0.6 * u), 0.26 + 0.07 * Math.sin(u * Math.PI * 0.85) - 0.07 * u * u, 0.005)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tg = new THREE.TubeGeometry(curve, 32, 0.0155, 10, false); const p = tg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)); const t = Math.floor(i / 11) / 32; const c = curve.getPoint(Math.min(1, t)); const d = v.sub(c);
      const k = (0.85 + 0.15 * Math.sin(Math.min(1, t * 4) * Math.PI / 2)) * (1 - 0.75 * Math.pow(t, 3)); const n = c.clone().normalize(); const dn = n.multiplyScalar(d.dot(n));
      d.sub(dn).multiplyScalar(k).add(dn.multiplyScalar(0.42 * k)); p.setXYZ(i, c.x + d.x, c.y + d.y, c.z + d.z);
    }
    tg.computeVertexNormals(); b.add(mesh(tg, browM, false));
    b.userData.s = s; brows.push(b);
  }
  // ears: rounded shell + rim + inner bowl
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.copy(surf(s * 1.45, -0.22, -0.012)); e.rotation.y = s * 1.0; e.scale.setScalar(1.3); head.add(e);
    const shell = mesh(new THREE.SphereGeometry(0.05, 24, 18), headMat); shell.scale.set(0.62, 1.0, 0.45); e.add(shell);
    const bowl = mesh(new THREE.SphereGeometry(0.032, 20, 14), new THREE.MeshStandardMaterial({ color: 0xbdb9b1, roughness: 0.8 })); bowl.scale.set(0.6, 1.0, 0.25); bowl.position.set(-s * 0.002, -0.004, 0.009); e.add(bowl);
  }
  // moustache: two bushy sweeps of salt-and-pepper clumps from the philtrum out and down
  const mTex = strandTex('#8e8c88', [[0.3, 'rgba(34,33,32,0.6)'], [0.65, 'rgba(120,118,114,0.6)'], [1, 'rgba(210,208,202,0.6)']]);
  const locks = [];
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) {
    const t = i / 25, az0 = s * (-0.02 + 0.3 * t), el0 = -0.405 + 0.025 * Math.sin(t * Math.PI) + (rnd(i + s * 40) - 0.5) * 0.03;
    const az1 = s * (0.06 + 0.36 * t + 0.03 * rnd(i + 7)), el1 = -0.52 - 0.06 * t * t - 0.015 * rnd(i + 9);
    const P = []; for (let k = 0; k <= 4; k++) { const u = k / 4; P.push(surf(az0 + (az1 - az0) * u, el0 + (el1 - el0) * u, 0.004 + 0.011 * Math.sin(u * Math.PI * 0.8) + 0.004 * rnd(i + k))); }
    const tone = 0.8 + 0.5 * rnd(i * 3 + s);
    locks.push(lockGeo(P, 0.02 + 0.01 * rnd(i + 11), 0.0065, { N: 10, M: 8, tone: () => tone, ao: 0.8 }));
  }
  const mo = mesh(mergeGeometries(locks), hairMat(mTex)); mo.receiveShadow = false; head.add(mo);
  return { brows };
}

// ---------- hair: swept back, charcoal top, silver temples, a wave over the forehead ----------
function hairR(az, el) { const front = sm(0.2, 0.9, Math.cos(az)); return 1.07 + 0.1 * Math.pow(Math.max(0, Math.sin(el)), 1.3) + 0.12 * front * Math.exp(-(((el - 1.2) / 0.32) ** 2)) + 0.05 * Math.exp(-(((el - 0.5) / 0.4) ** 2)) * (1 - front); }
function hairline(az) { const a = Math.abs(az); return 1.0 - 0.85 * sm(0.4, 1.35, a) - 0.45 * sm(1.6, 2.8, a); }
const HP = (az, el, k) => new THREE.Vector3(Math.sin(az) * Math.cos(el) * R * SKULL_S.x * k, Math.sin(el) * R * SKULL_S.y * k, Math.cos(az) * Math.cos(el) * R * SKULL_S.z * k);
export function buildHair(head, mergeGeometries) {
  const tex = strandTex('#6e6c6a', [[0.3, 'rgba(30,29,28,0.22)'], [0.8, 'rgba(96,94,92,0.22)'], [1, 'rgba(190,188,184,0.25)']]);
  const lockM = hairMat(tex);
  // grey level: charcoal on top, silver at the temples / sides
  const toneAt = (p) => { const az = Math.atan2(p.x, p.z), el = Math.asin(Math.max(-1, Math.min(1, p.y / p.length()))); return 0.85 + 0.9 * sm(0.85, 0.2, el) * sm(0.45, 1.2, Math.abs(az)); };
  // bulk under the clumps
  {
    const g = new THREE.SphereGeometry(1, 120, 80), p = g.attributes.position, uvA = g.attributes.uv, colA = [], keep = [];
    for (let i = 0; i < p.count; i++) {
      const az = Math.atan2(p.getX(i), p.getZ(i)), el = Math.asin(Math.max(-1, Math.min(1, p.getY(i)))), hl = hairline(az);
      const k = 1.0 + (hairR(az, el) * 0.97 - 1.0) * sm(hl - 0.04, hl + 0.25, el), v = HP(az, el, k);
      p.setXYZ(i, v.x, v.y, v.z); uvA.setXY(i, uvA.getX(i) * 14, 0.2 + uvA.getY(i) * 0.6); keep.push(el > hl - 0.03);
      const c = 0.5 * toneAt(v); colA.push(c, c, c);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3));
    const ix = g.index.array, nx = []; for (let t = 0; t < ix.length; t += 3) if (keep[ix[t]] && keep[ix[t + 1]] && keep[ix[t + 2]]) nx.push(ix[t], ix[t + 1], ix[t + 2]);
    g.setIndex(nx); g.computeVertexNormals(); const bm = mesh(g, lockM, false); bm.receiveShadow = false; head.add(bm);
  }
  const locks = [];
  // each clump: root at the hairline / scalp, flows back over the head (and toward the character's right on top),
  // lifted into a wave in front, tips flicking out at the back and sides
  const add = (az0, el0, len, w, seed, opt = {}) => {
    let p = new THREE.Vector3().copy(dirOf(az0, el0)); const path = []; const n = 14;
    const sweep = opt.sweep ?? -0.35, lift = opt.lift ?? 0.06, flick = opt.flick ?? 0.06;
    for (let s = 0; s <= n; s++) {
      const u = s / n, az = Math.atan2(p.x, p.z), el = Math.asin(p.y);
      path.push(HP(az, el, (s === 0 ? 0.99 : Math.max(hairR(az, el), 1.04) + 0.01) + lift * Math.sin(Math.min(1, u * 1.4) * Math.PI) * (0.6 + 0.8 * sm(0.4, 1.1, el)) + flick * u * u * u + (rnd(seed) - 0.5) * 0.02));
      // direction: backward over the top (-z), some sideways sweep, gravity once past the crown
      const back = new THREE.Vector3(0, 0, -1).addScaledVector(p, -p.z * -1 * -1); back.set(0, 0, -1); back.addScaledVector(p, -back.dot(p));
      const up = new THREE.Vector3(0, 1, 0); up.addScaledVector(p, -up.dot(p));
      const sw = new THREE.Vector3(1, 0, 0); sw.addScaledVector(p, -sw.dot(p));
      const dir = back.normalize().addScaledVector(up, (opt.rise ?? 0.6) * sm(0.2, 0.9, p.z)).addScaledVector(sw, sweep).addScaledVector(new THREE.Vector3(0, -1, 0), (opt.grav ?? 0.25) * sm(0.2, -0.4, p.z));
      p.addScaledVector(dir.normalize(), len / n / R).normalize();
    }
    const subs = opt.subs ?? (1 + Math.floor(rnd(seed + 1) * 2.5));
    for (let s = 0; s < subs; s++) {
      const off = subs > 1 ? s / (subs - 1) - 0.5 : 0, cut = 1 - 0.2 * rnd(seed + s * 5), m = Math.max(4, Math.round((n + 1) * cut));
      const P = path.slice(0, m).map((q, i) => { const u = i / n; const t = new THREE.Vector3(0, 1, 0).cross(q).normalize(); return q.clone().addScaledVector(t, off * w * (0.5 + 1.2 * sm(0.55, 1, u))).add(new THREE.Vector3(0, 0.006 * s * u, 0)); });
      locks.push(lockGeo(P, w * (subs > 1 ? 0.62 : 1), w * 0.2, { root: 0.3, tone: (u, c) => toneAt(c) * (0.7 + 0.6 * rnd(seed + s + 3)) }));
    }
  };
  // front wave: roots along the hairline, rising and rolling back / to the character's right
  for (let i = 0; i < 22; i++) { const t = (i + 0.5) / 22, az = -0.95 + 1.9 * t + (rnd(i + 1) - 0.5) * 0.05; add(az, hairline(az) - 0.02 + 0.03 * rnd(i + 2), 0.2 + 0.08 * rnd(i + 3), 0.045 + 0.02 * rnd(i + 4), i * 11 + 1, { sweep: -0.55 + 0.25 * t, lift: 0.08 + 0.05 * rnd(i + 5), rise: 1.3, flick: 0.04 + 0.08 * sm(0.6, 0, t) }); }
  // second row a bit further back
  for (let i = 0; i < 18; i++) { const t = (i + 0.5) / 18, az = -1.0 + 2.0 * t + (rnd(i + 21) - 0.5) * 0.06; add(az, hairline(az) + 0.15 + 0.05 * rnd(i + 22), 0.2 + 0.06 * rnd(i + 23), 0.05, i * 13 + 300, { sweep: -0.45, lift: 0.045, rise: 0.8 }); }
  // sides: combed back over / above the ears, silver
  for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const az = s * (0.95 + 0.5 * (i / 13)), el = hairline(az) + 0.04 + 0.5 * rnd(i + 40 + s); add(az, el, 0.13 + 0.07 * rnd(i + 41), 0.04, i * 17 + 500 + s * 50, { sweep: 0.15 * s, lift: 0.025, rise: 0.15, grav: 0.4, flick: 0.035 }); }
  // crown / back: down toward the nape
  for (let i = 0; i < 40; i++) { const az = Math.PI * (0.55 + 0.9 * rnd(i + 60)) * (rnd(i + 61) < 0.5 ? -1 : 1), el = 0.2 + 1.0 * rnd(i + 62); add(az, el, 0.12 + 0.06 * rnd(i + 63), 0.05, i * 19 + 800, { sweep: 0, lift: 0.03, rise: 0, grav: 0.9, flick: 0.03 }); }
  for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) add(sd * (1.05 + 0.15 * i), 0.55 + 0.08 * i, 0.15, 0.035, i * 5 + 990 + sd * 9, { sweep: 0.25 * sd, lift: 0.03, rise: 0.1, grav: 0.3, flick: 0.13, subs: 2 });
  for (let i = 0; i < 5; i++) add(-0.35 - 0.1 * i + 0.05 * rnd(i + 970), 1.15 - 0.05 * i, 0.2, 0.03, i * 9 + 975, { sweep: -1.2, lift: 0.1, rise: 0.9, flick: 0.16, subs: 2 });
  // flicked tips escaping at the back-right of the wave (reference: wispy points on the left of the picture)
  for (let i = 0; i < 6; i++) add(-0.7 - 0.12 * i, 0.95 - 0.08 * i, 0.22, 0.035, i * 7 + 950, { sweep: -1.0, lift: 0.12, rise: 0.5, flick: 0.14, subs: 2 });
  const hm = mesh(mergeGeometries(locks), lockM); hm.receiveShadow = false; head.add(hm);   // no self-shadowing (acne turns it black); AO is in the vertex colours
}

// ---------- rig ----------
export function updateRig(rig, st) {
  const lid = Math.min(1, Math.max(-0.2, st.lid));
  for (const e of rig.eyes) {
    e.up.rotation.x = -0.72 + lid * 1.3;
    e.lo.rotation.x = 0.42 - 0.22 * (st.squint || 0);
    e.ball.rotation.set(-(st.lookY || 0) * 0.32, (st.lookX || 0) * 0.4, 0);
  }
  for (const b of rig.brows) {
    const s = b.userData.s, up = (st.brows || 0) * 0.014 + (st.browsOut || 0) * 0.004 - (st.frown || 0) * 0.006;
    b.position.set(0, up, 0); b.rotation.set(0, 0, s * ((st.frown || 0) * 0.16 - (st.sad || 0) * 0.14 - (st.brows || 0) * 0.04));
  }
}

// carved lines + mouth on the face decal (decal: x = (az/(0.62PI)+0.5)*256, el = 0.2PI - y/256*0.5PI)
const DY = el => (0.2 * Math.PI - el) / (0.5 * Math.PI) * 256, DX = az => (az / (0.62 * Math.PI) + 0.5) * 256;
function groove(g, pts, a = 0.35, w = 2.2) {   // dark crease with a soft light edge below = carved look
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = `rgba(255,255,255,${a * 0.5})`; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y + 1.6) : g.moveTo(x, y + 1.6)); g.stroke();
  g.strokeStyle = `rgba(95,88,80,${a})`; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
}
export function drawMouth(g, st, FW, FH) {
  g.clearRect(0, 0, FW, FH);
  if (!g._base) {
    const c = document.createElement('canvas'); c.width = FW; c.height = FH; const s = c.getContext('2d');
    for (const e0 of [0.56, 0.64, 0.72]) { const pts = []; for (let k = 0; k <= 16; k++) { const az = -0.42 + 0.84 * k / 16; pts.push([DX(az), DY(e0 + 0.03 * Math.sin(az * 4)) + 1]); } groove(s, pts, e0 === 0.64 ? 0.32 : 0.22, 1.8); }
    for (const sd of [-1, 1]) {
      // crow's feet
      for (let k = 0; k < 3; k++) { const x0 = DX(sd * 0.76), y0 = DY(-0.08 + (k - 1) * 0.06); groove(s, [[x0, y0], [x0 + sd * 9, y0 + (k - 1) * 3]], 0.25, 1.4); }
      // under-eye bag line
      const pts = []; for (let k = 0; k <= 10; k++) { const az = sd * (0.3 + 0.32 * k / 10); pts.push([DX(az), DY(-0.3 - 0.03 * Math.sin(k / 10 * Math.PI))]); } groove(s, pts, 0.28, 1.6);
      // smile folds beside the moustache
      groove(s, [[DX(sd * 0.5), DY(-0.38)], [DX(sd * 0.52), DY(-0.52)], [DX(sd * 0.47), DY(-0.66)]], 0.3, 2);
    }
    // nostril shadows under the small nose
    for (const sd of [-1, 1]) { s.fillStyle = 'rgba(90,84,78,0.35)'; s.beginPath(); s.ellipse(128 + sd * 6, DY(-0.37), 3, 1.6, sd * 0.4, 0, Math.PI * 2); s.fill(); }
    g._base = c;
  }
  g.drawImage(g._base, 0, 0);
  const my = DY(-0.7), open = Math.min(1, st.open || 0), smile = st.smile || 0, sad = st.sad || 0;
  const hw = 33 + (st.mw || 0) * 6 + smile * 4 - (st.round || 0) * 9;
  g.lineCap = 'round';
  if (open > 0.06) {
    const h = 3 + open * 18;
    g.fillStyle = '#3a1a1a'; g.strokeStyle = '#2a2524'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(128 - hw, my - smile * 3); g.quadraticCurveTo(128, my - h * 0.2, 128 + hw, my - smile * 3);
    g.quadraticCurveTo(128, my + h + smile * 3, 128 - hw, my - smile * 3); g.closePath(); g.fill(); g.stroke();
    if (open > 0.25) { g.fillStyle = '#f2ede6'; g.fillRect(128 - hw * 0.5, my - 1, hw, Math.min(5, h * 0.22)); }
  } else {
    const c = (smile - sad) * 9 + 3;
    g.strokeStyle = 'rgba(30,27,26,0.95)'; g.lineWidth = 2.8;
    g.beginPath(); g.moveTo(128 - hw, my - c * 0.5); g.quadraticCurveTo(128, my + c, 128 + hw + 4, my - c * 0.6 - 2); g.stroke();
  }
}
