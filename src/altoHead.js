// Alto's "animated feature" head, modelled on the owner's reference portrait (young guy in a green hoodie):
// soft round face with full cheeks and a small chin, warm peach skin, big brown eyes set wide under heavy relaxed lids,
// thick dark brows half hidden by hair, soft rounded nose low on the face, small closed smirk; a big messy mop of
// black-brown hair in chunky pointed clumps: fringe over the brows (one lock between the eyes), locks down both
// temples, big flyaway clumps sticking out on the character's right (image left), spiky tips on top.
// Hair carries per-vertex wind weights (aWind = 0 at the root .. 1 at the tip, aPhase per clump): set
// head.userData.hairMats[i].userData.wind.value (vec3, metres) and .time.value to blow it in the wind.
// Head-local space: metres, face looks +Z, head centre at the origin (same as stylize.js).
import * as THREE from 'three';

const R = 0.2;
export const SKIN = 0xf4c0a2;
export const skinMat = new THREE.MeshPhysicalMaterial({ color: SKIN, roughness: 0.55, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xe07a6a), envMapIntensity: 0.4 });
const rnd = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
export const SKULL_S = new THREE.Vector3(1.0, 1.0, 0.97);
const dirOf = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

// ---------- skull: sphere + sculpted face + rounded jaw ----------
export function sculpt(nx, ny, nz) {
  if (nz < -0.25) return 0;
  const az = Math.atan2(nx, nz), el = Math.asin(Math.max(-1, Math.min(1, ny)));
  const G = (a0, e0, sa, se) => Math.exp(-(((az - a0) / sa) ** 2 + ((el - e0) / se) ** 2));
  let d = 0;
  const tq = (az / 0.135) ** 2 + ((el + 0.27) / 0.115) ** 2; if (tq < 1) d += 0.024 * Math.pow(1 - tq, 1.4);   // small round button nose
  d += 0.004 * Math.exp(-((az / 0.08) ** 2)) * sm(0.05, -0.08, el) * sm(-0.32, -0.2, el);            // barely-there bridge
  for (const s of [-1, 1]) {
    d += 0.007 * G(s * 0.12, -0.31, 0.06, 0.05);      // alae
    d += 0.02 * G(s * 0.62, -0.28, 0.48, 0.36);       // full round cheeks
    d += 0.003 * G(s * 0.8, -0.7, 0.5, 0.45);        // round jaw
    d -= 0.011 * G(s * 0.5, 0.03, 0.22, 0.15);        // eye sockets
    d += 0.004 * G(s * 0.5, -0.19, 0.2, 0.06);        // soft under-eye
    d += 0.005 * G(s * 0.48, 0.38, 0.34, 0.08);       // brow ridge
  }
  d += 0.009 * G(0, -0.53, 0.3, 0.15);                // muzzle
  d += 0.008 * G(0, -0.98, 0.22, 0.14);               // soft chin
  d += 0.03 * G(0, -0.8, 0.5, 0.28);                  // lower-face mass: mouth-to-chin faces the camera
  return d * sm(-0.25, 0.15, nz);
}
const _n = new THREE.Vector3();
export function deformPoint(v) {
  const l = v.length(); _n.copy(v).divideScalar(l);
  v.addScaledVector(_n, sculpt(_n.x, _n.y, _n.z) * l / R);
  let { x, y, z } = v; const yn = y / R;
  if (yn < 0) { const k = Math.pow(-yn, 1.5); x *= 1 - 0.26 * k; y *= 1 - 0.13 * Math.pow(-yn, 1.2); z *= 1 - 0.04 * k; if (z > 0) z += (0.045 * sm(-0.25, -0.98, yn) + 0.008 * Math.pow(-yn, 1.25)) * Math.sqrt(z / R); }   // full lower face, round chin forward
  return v.set(x * SKULL_S.x, y * SKULL_S.y, z * SKULL_S.z);
}
export function deformGeo(g) {
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); deformPoint(v); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
export function skullGeo() { return deformGeo(new THREE.SphereGeometry(R, 200, 150)); }
export function surf(az, el, off = 0) { const p = deformPoint(dirOf(az, el).multiplyScalar(R)); return p.multiplyScalar(1 + off / p.length()); }
export function onSkull(az, el, r = R) { return surf(az, el, r - R); }

// ---------- eyes ----------
function eyeTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#f3efe9'; g.fillRect(0, 0, 1024, 512);
  const cx = 256, cy = 256, ri = 90;                          // u = 0.25 is +Z (front) on a three.js sphere
  const rg = g.createRadialGradient(cx, cy + 10, 8, cx, cy, ri);
  rg.addColorStop(0, '#170c06'); rg.addColorStop(0.38, '#2e1a10'); rg.addColorStop(0.7, '#553724'); rg.addColorStop(0.9, '#3e2819'); rg.addColorStop(1, '#140b06');
  g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, ri, 0, Math.PI * 2); g.fill();
  const lo = g.createRadialGradient(cx, cy + 40, 5, cx, cy + 40, 60); lo.addColorStop(0, 'rgba(160,110,70,0.35)'); lo.addColorStop(1, 'rgba(160,110,70,0)'); g.fillStyle = lo; g.beginPath(); g.arc(cx, cy, ri - 6, 0, Math.PI * 2); g.fill();
  for (let k = 0; k < 140; k++) { const a = k / 140 * Math.PI * 2; g.strokeStyle = `rgba(${140 + rnd(k) * 70},${90 + rnd(k + 9) * 50},45,0.18)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34); g.lineTo(cx + Math.cos(a) * (ri - 8), cy + Math.sin(a) * (ri - 8)); g.stroke(); }
  g.fillStyle = '#070403'; g.beginPath(); g.arc(cx, cy, 34, 0, Math.PI * 2); g.fill();
  const sh = g.createLinearGradient(0, 150, 0, 256); sh.addColorStop(0, 'rgba(70,45,35,0.35)'); sh.addColorStop(1, 'rgba(70,45,35,0)'); g.fillStyle = sh; g.fillRect(0, 0, 1024, 256);   // lid shadow
  g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(cx - 26, cy - 14, 11, 9, -0.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(cx + 22, cy + 30, 5, 4, 0, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const EYE = { r: 0.056, az: 0.51, el: 0.02, out: 0.37 };
export function buildEyes(head) {
  const eyeM = new THREE.MeshPhysicalMaterial({ map: eyeTex(), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.4 });
  const lashM = new THREE.MeshStandardMaterial({ color: 0x120b08, roughness: 0.55 });
  const creaseM = new THREE.MeshStandardMaterial({ color: 0xd49e86, roughness: 0.75 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const S = surf(s * EYE.az, EYE.el); const pos = S.clone().multiplyScalar((S.length() - EYE.r * (1 - EYE.out)) / S.length());
    const g = new THREE.Group(); g.position.copy(pos); head.add(g);
    const ball = mesh(new THREE.SphereGeometry(EYE.r, 56, 40), eyeM, false); g.add(ball);
    const lids = new THREE.Group(); lids.rotation.set(0, s * 0.38, -s * 0.04, 'YXZ'); g.add(lids);
    const rl = EYE.r * 1.055;
    const up = new THREE.Group(); lids.add(up);
    up.add(mesh(new THREE.SphereGeometry(rl, 56, 20, 0, Math.PI * 2, 0, Math.PI / 2), skinMat));
    const lash = mesh(new THREE.TorusGeometry(rl, 0.0058, 8, 56, Math.PI), lashM, false); lash.rotation.x = Math.PI / 2; lash.scale.set(1.01, 1, 0.65); up.add(lash);
    const wing = mesh(new THREE.ConeGeometry(0.0045, 0.014, 8), lashM, false); wing.position.set(s * rl * 0.99, -0.001, -0.005); wing.rotation.set(0, 0, s * (Math.PI / 2 + 0.3)); up.add(wing);
    const crease = mesh(new THREE.TorusGeometry(rl * 1.01, 0.0016, 6, 48, Math.PI * 0.82), creaseM, false); crease.rotation.set(Math.PI / 2 - 0.68, 0, Math.PI * 0.09); up.add(crease);
    const lo = new THREE.Group(); lids.add(lo);
    lo.add(mesh(new THREE.SphereGeometry(rl * 0.996, 56, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skinMat));
    const ll = mesh(new THREE.TorusGeometry(rl * 0.999, 0.0017, 6, 48, Math.PI), new THREE.MeshStandardMaterial({ color: 0xc8907c, roughness: 0.7 }), false); ll.rotation.x = Math.PI / 2; ll.scale.set(0.96, 1, 1); lo.add(ll);
    eyes.push({ s, g, ball, up, lo });
  }
  return eyes;
}

// ---------- brows, ears ----------
export function buildFeatures(head) {
  const browM = new THREE.MeshStandardMaterial({ color: 0x15100d, roughness: 0.85 });
  const brows = [];
  for (const s of [-1, 1]) {
    const b = new THREE.Group(); head.add(b);
    const pts = []; for (let k = 0; k <= 10; k++) { const u = k / 10; pts.push(surf(s * (0.17 + 0.56 * u), 0.4 + 0.07 * Math.sin(u * Math.PI) - 0.07 * u, 0.004)); }
    const curve = new THREE.CatmullRomCurve3(pts), SEG = 32, RS = 10;
    const tg = new THREE.TubeGeometry(curve, SEG, 0.0135, RS, false); const p = tg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)); const t = Math.floor(i / (RS + 1)) / SEG; const c = curve.getPoint(Math.min(1, t)); const d = v.sub(c);
      const k = (0.8 + 0.2 * Math.sin(Math.min(1, t * 4) * Math.PI / 2)) * (1 - 0.8 * Math.pow(t, 2.4)); const n = c.clone().normalize(); const dn = n.multiplyScalar(d.dot(n));
      d.sub(dn).multiplyScalar(k).add(dn.multiplyScalar(0.38 * k)); p.setXYZ(i, c.x + d.x, c.y + d.y, c.z + d.z);
    }
    tg.computeVertexNormals(); b.add(mesh(tg, browM, false));
    b.userData.s = s; brows.push(b);
  }
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(R * 0.21, 18, 14), skinMat); e.scale.set(0.42, 1.0, 0.7); e.position.copy(surf(s * 1.46, -0.16, -0.008)); head.add(e); }
  return { brows };
}

// ---------- hair ----------
function strandTex(alpha) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#16120f'; g.fillRect(0, 0, 256, 512);
  for (let k = 0; k < 900; k++) {
    const x = rnd(k * 1.3) * 256, r = rnd(k + 0.7);
    const col = r < 0.4 ? 'rgba(4,3,3,0.55)' : r < 0.82 ? 'rgba(52,47,44,0.45)' : 'rgba(176,172,168,0.42)';
    g.strokeStyle = col; g.lineWidth = 0.4 + rnd(k + 4) * 1.1; g.beginPath(); g.moveTo(x, 0);
    g.bezierCurveTo(x + (rnd(k + 2) - 0.5) * 8, 170, x + (rnd(k + 3) - 0.5) * 8, 340, x + (rnd(k + 5) - 0.5) * 5, 512); g.stroke();
  }
  if (alpha) for (let x = 0; x < 256; x += 2) { const end = 0.86 + 0.14 * Math.pow(rnd(x * 0.37 + 9), 0.6); g.clearRect(x, 0, 2, (1 - end) * 512); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t;
}
// one clump: pointed blade along a curve, lens cross-section (convex top), vertex AO at the root and underside;
// wind weight grows toward the tip
function lockGeo(pts, w, th, { N = 22, M = 12, shade = 1, ao = 0.4, out = null, root = 0.55, phase = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts), pos = [], uv = [], col = [], wind = [], ph = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, c = curve.getPoint(u), tan = curve.getTangent(u), o = (out ? out(u, c) : c).clone().normalize();
    const side = new THREE.Vector3().crossVectors(tan, o).normalize(), nrm = new THREE.Vector3().crossVectors(side, tan).normalize();
    const taper = Math.pow(1 - Math.pow(u, 2.0), 0.85) * (root + (1 - root) * Math.sin(Math.min(1, u * 3) * Math.PI / 2)), ww = w * taper + 0.0004, tt = th * taper + 0.0004;
    const a0 = ao + (1 - ao) * sm(0, 0.45, u);
    for (let j = 0; j < M; j++) {
      const a = j / M * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), top = sa > 0;
      const p = c.clone().addScaledVector(side, ca * ww).addScaledVector(nrm, (top ? sa * tt : sa * tt * 0.4) - 0.3 * tt * ca * ca);
      pos.push(p.x, p.y, p.z); uv.push(j / M * 2, u);
      const k = a0 * shade * (top ? 0.88 + 0.12 * sa : 0.6) * (1 - 0.15 * ca * ca); col.push(k, k, k);
      wind.push(Math.pow(u, 1.6)); ph.push(phase);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aWind', new THREE.Float32BufferAttribute(wind, 1)); g.setAttribute('aPhase', new THREE.Float32BufferAttribute(ph, 1));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// hair volume (radius factor x skull) and hairline
export function hairR(az, el) {
  const side = Math.abs(Math.sin(az));
  return 1.08 + 0.33 * Math.pow(Math.max(0, Math.sin(el)), 1.3) + 0.0 * side * Math.exp(-(((el - 0.6) / 0.5) ** 2)) + 0.01 * Math.sin(az * 5 + el * 3) * Math.sin(el * 4 - az * 2);
}
function hairline(az) { const a = Math.abs(az); return 0.84 - 0.22 * sm(0.3, 0.9, a) - 0.42 * sm(0.75, 1.35, a) - 0.4 * sm(1.6, 2.7, a); }
const HP = (az, el, k) => new THREE.Vector3(Math.sin(az) * Math.cos(el) * R * SKULL_S.x * k, Math.sin(el) * R * SKULL_S.y * k, Math.cos(az) * Math.cos(el) * R * SKULL_S.z * k);
function kAt(az, el) { const hl = hairline(az); return 1.08 + (hairR(az, el) - 1.08) * sm(hl - 0.15, hl + 0.35, el); }
const lerp = (a, b, t) => a + (b - a) * t;

function hairMaterial(alpha) {
  const m = new THREE.MeshPhysicalMaterial({
    map: strandTex(alpha), vertexColors: true, roughness: 0.34, sheen: 0.6, sheenRoughness: 0.4, sheenColor: new THREE.Color(0x77757c),
    specularIntensity: 0.85, specularColor: new THREE.Color(0xb4b0ac), envMapIntensity: 0.4, side: THREE.DoubleSide, alphaTest: alpha ? 0.5 : 0,
  });
  const wind = { value: new THREE.Vector3() }, time = { value: 0 };
  m.userData.wind = wind; m.userData.time = time;
  m.onBeforeCompile = sh => {
    sh.uniforms.uWind = wind; sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWind; attribute float aPhase; uniform vec3 uWind; uniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n float gust = 0.75 + 0.25 * sin(uTime * 7.0 + aPhase * 6.283) + 0.12 * sin(uTime * 17.0 + aPhase * 19.0);\n transformed += uWind * aWind * gust;');
  };
  m.customProgramCacheKey = () => 'altoHairWind' + (alpha ? 1 : 0);
  return m;
}

export function buildHair(head, mergeGeometries) {
  const lockM = hairMaterial(true), bulkM = hairMaterial(false);
  // bulk mass under the clumps
  {
    const g = new THREE.SphereGeometry(1, 120, 80), p = g.attributes.position, uvA = g.attributes.uv, colA = [], keep = [], wA = [], pA = [];
    for (let i = 0; i < p.count; i++) {
      const az = Math.atan2(p.getX(i), p.getZ(i)), el = Math.asin(Math.max(-1, Math.min(1, p.getY(i)))), hl = hairline(az);
      const k = 1.0 + (hairR(az, el) * 0.97 - 1.0) * sm(hl - 0.05, hl + 0.3, el), v = HP(az, el, k);
      p.setXYZ(i, v.x, v.y, v.z); uvA.setXY(i, uvA.getX(i) * 14, 0.15 + uvA.getY(i) * 0.6); keep.push(el > hl - 0.04);
      const c = 0.3 + 0.25 * sm(hl, hl + 0.7, el); colA.push(c, c, c); wA.push(0); pA.push(0);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3)); g.setAttribute('aWind', new THREE.Float32BufferAttribute(wA, 1)); g.setAttribute('aPhase', new THREE.Float32BufferAttribute(pA, 1));
    const ix = g.index.array, nx = []; for (let t = 0; t < ix.length; t += 3) if (keep[ix[t]] && keep[ix[t + 1]] && keep[ix[t + 2]]) nx.push(ix[t], ix[t + 1], ix[t + 2]);
    g.setIndex(nx); g.computeVertexNormals(); const bm = mesh(g, bulkM, false); bm.receiveShadow = false; head.add(bm);
  }
  const locks = [], SK = globalThis.HAIRSKIP || '';   // debug: skip hair groups by number
  let seedN = 0;
  // a clump through control points [az, el, k], split into `subs` pointed tips over its last part
  const clump = (ctrl, w, opt = {}) => {
    const seed = ++seedN * 7.31, subs = opt.subs ?? (1 + Math.floor(rnd(seed) * 2.6)), th = w * (opt.th ?? 0.22);
    const base = new THREE.CatmullRomCurve3(ctrl.map(([a, e, k]) => HP(a, e, k))), n = 26, P0 = base.getPoints(n);
    for (let s = 0; s < subs; s++) {
      const off = subs > 1 ? s / (subs - 1) - 0.5 : 0, cut = s === Math.floor(subs / 2) ? 1 : 1 - (opt.cut ?? 0.22) * (0.4 + 0.6 * rnd(seed + s * 3)), m = Math.max(5, Math.round(n * cut));
      const P = [];
      for (let i = 0; i <= m; i++) {
        const u = i / n, q = P0[i], t = base.getTangent(Math.min(1, u)), sd = new THREE.Vector3().crossVectors(t, q).normalize();
        P.push(q.clone().addScaledVector(sd, off * w * (0.3 + 1.4 * sm(0.5, 1, u))).addScaledVector(q.clone().normalize(), 0.002 * s * u));
      }
      locks.push(lockGeo(P, w * (subs > 1 ? 0.64 : 1), th * (subs > 1 ? 0.85 : 1), { shade: (opt.shade ?? 1) * (0.88 + 0.18 * rnd(seed + s)), phase: rnd(seed + 11), ao: opt.ao ?? 0.45, root: opt.root ?? 0.55 }));
    }
  };
  // 1) scalp texture: broad clumps flowing from the crown down the sides (the back is inside the hood: skipped)
  const crown = [0.4, 1.3];
  for (let i = 0; i < 55 && !SK.includes('1'); i++) {
    const y = 1 - (i + 0.5) / 55 * 1.2, rr = Math.sqrt(Math.max(0, 1 - y * y)), ph = i * 2.39996;
    const d = new THREE.Vector3(Math.cos(ph) * rr, y, Math.sin(ph) * rr), az = Math.atan2(d.x, d.z), el = Math.asin(d.y);
    if (el < hairline(az) + 0.08 || Math.cos(az) < -0.45) continue;
    if (Math.cos(az) > 0.45 && el < 1.1) continue;   // the front belongs to the fringe
    const ea = Math.max(-0.4, el - 0.45 - 0.2 * rnd(i)), aa = az + (az < 0.4 ? -0.3 : 0.1);
    const ca = lerp(crown[0], az, 0.55), ce = lerp(crown[1], el, 0.55), lift = 0.02 + 0.025 * rnd(i + 3);
    clump([[lerp(ca, az, 0.3), lerp(ce, el, 0.3), kAt(az, el) - 0.03], [az, el, kAt(az, el) + lift], [lerp(az, aa, 0.55), lerp(el, ea, 0.55), kAt(az, ea) + lift * 0.8], [aa, ea, kAt(aa, ea) + 0.02 + 0.04 * rnd(i + 5)]], 0.065 + 0.02 * rnd(i + 7), { shade: 0.85, subs: 1 + Math.floor(rnd(i + 8) * 1.8), th: 0.16 });
  }
  // 2) top: broad locks swooping from the crown (character's left) over the top toward the character's right,
  //    the front ones flick out past the hood rim (the messy wisps on the image-left of the reference)
  for (let i = 0; i < 12 && !SK.includes('2'); i++) {
    const t = i / 11, a0 = 1.0 - 0.95 * t + 0.08 * rnd(i + 19), e0 = 0.95 + 0.5 * Math.sin(t * Math.PI * 0.85) + 0.04 * rnd(i + 20);
    const front = t > 0.35, a1 = front ? -0.66 - 0.24 * rnd(i + 21) : a0 - 1.5 - 0.3 * rnd(i + 21), e1 = front ? 0.4 + 0.5 * rnd(i + 22) : e0 - 0.35 - 0.25 * rnd(i + 22);
    const am = lerp(a0, a1, 0.5), emid = lerp(e0, e1, 0.4) + 0.1, km = kAt(am, emid) + 0.06;
    const tipK = kAt(a1, e1) + 0.08, tipE = front ? e1 + 0.03 + 0.05 * rnd(i + 26) : e1;
    clump([[a0 + 0.2, e0 + 0.05, kAt(a0, e0) - 0.05], [a0, e0, kAt(a0, e0) + 0.05], [am, emid, km], [lerp(am, a1, 0.6), lerp(emid, e1, 0.6), kAt(a1, e1) + 0.06], [a1 - 0.06, tipE, front ? kAt(a1, tipE) + 0.05 : tipK]],
      0.07 + 0.02 * rnd(i + 24), { shade: 1.05, subs: 2 + Math.floor(rnd(i + 25) * 1.8), cut: 0.3, root: 0.7, th: 0.18 });
  }
  // 3) fringe: broad pointed locks arching off the top and falling over the forehead to the brows,
  //    one between the eyes, locks down both temples  [tip az, tip el, half width, sideways bend, root az]
  const FR = [[-1.3, -0.12, 0.032, -0.04, -1.06], [-1.06, -0.04, 0.036, -0.08, -0.72], [-0.86, 0.2, 0.034, -0.14, -0.4], [-0.62, 0.4, 0.03, -0.13, -0.2],
    [-0.42, 0.42, 0.028, -0.12, -0.02], [-0.24, 0.33, 0.03, -0.12, 0.14], [-0.07, 0.12, 0.036, -0.13, 0.3], [0.12, 0.4, 0.028, -0.08, 0.4],
    [0.32, 0.62, 0.018, -0.02, 0.36], [0.54, 0.3, 0.032, 0.02, 0.5], [0.73, 0.34, 0.03, 0.04, 0.66], [0.88, -0.06, 0.034, 0.05, 0.8], [0.98, 0.12, 0.034, 0.05, 0.86], [1.1, 0.04, 0.032, 0.05, 1.0], [1.22, -0.06, 0.032, 0.04, 1.1], [1.32, -0.12, 0.03, 0.03, 1.2], [-1.18, -0.02, 0.032, -0.05, -0.92]];
  const fringe = ([at, et, w, bend, ar], layer) => {
    const side = Math.abs(at) > 0.95, er = (side ? 1.0 : 1.25) + 0.05 * rnd(at * 9 + layer);
    const crest = side ? 0.78 : 0.95 - 0.05 * Math.abs(at), kc = hairR(ar, crest) + 0.04 - 0.04 * layer;
    const ktip = et > 0.3 ? 1.1 : 1.085, hook = -bend * 0.25;
    clump([[ar + 0.05, er + 0.12, kAt(ar, er) - 0.04], [ar, er, kAt(ar, er) + 0.06], [lerp(ar, at, 0.3) + bend * 0.3, crest, kc],
      [lerp(ar, at, 0.62) + bend * 0.9, lerp(crest, et, 0.45), lerp(kc, ktip, 0.55) + 0.02], [lerp(ar, at, 0.87) + bend * 0.6, lerp(crest, et, 0.82), ktip + 0.012], [at + hook, et, ktip]],
      w * 1.45, { subs: layer ? 1 : 2 + Math.floor(rnd(at * 5 + 2) * 1.5), shade: layer ? 0.6 : 1.1, cut: 0.35, root: 0.75, th: 0.2 });
  };
  FR.filter(f => Math.abs(f[0]) < 1.2).forEach(f => fringe([f[0] + 0.08, f[1] + 0.2, f[2] * 1.2, f[3], f[4] + 0.06], 1));   // darker under-locks fill the pouf
  if (!SK.includes('3')) FR.forEach(f => fringe(f, 0));
  // 4) messy flyaway locks sticking out on the character's right (image left of the reference), in front of the hood rim
  const fly = (a0, e0, dx, dy, w, subs = 2, curl = 0.02) => {
    const b = HP(a0, e0, kAt(a0, e0) - 0.01), seed = ++seedN * 3.7;
    for (let s = 0; s < subs; s++) {
      const off = subs > 1 ? s / (subs - 1) - 0.5 : 0, sc = 1 - 0.3 * rnd(seed + s) * (s === Math.floor(subs / 2) ? 0 : 1);
      const P = []; for (let k = 0; k <= 8; k++) { const u = k / 8 * sc; P.push(b.clone().add(new THREE.Vector3(dx * u * (1 - 0.25 * u * u), dy * u + curl * 2.2 * u * u * u + off * w * 2.4 * u * u, 0.02 * u + 0.012 * Math.sin(u * Math.PI)))); }
      locks.push(lockGeo(P, w * (subs > 1 ? 0.6 : 1), w * 0.28, { N: 20, out: (u, c) => new THREE.Vector3(0, 0.55, 1), shade: 1.15, ao: 0.7, phase: rnd(seed + 5), root: 0.6 }));
    }
  };
  if (!SK.includes('4')) {
  fly(-0.8, 0.86, -0.12, 0.008, 0.022, 2, 0.008); fly(-0.88, 0.68, -0.13, -0.014, 0.024, 2, 0.01); fly(-0.95, 0.5, -0.1, -0.035, 0.02, 2, 0.006);
  fly(-0.7, 0.99, -0.09, 0.012, 0.018, 2, 0.006); }
  // 5) a few loose dark strands
  for (let i = 0; i < 16; i++) {
    const az = (rnd(i + 200) - 0.55) * 2.0, el = 0.8 + rnd(i + 201) * 0.4, k0 = kAt(az, el) + 0.05;
    const a2 = az - 0.25 - 0.3 * rnd(i + 203), e2 = el - 0.15 + 0.2 * (rnd(i + 204) - 0.5);
    locks.push(lockGeo([HP(az, el, k0), HP((az + a2) / 2, (el + e2) / 2 + 0.05, k0 + 0.05), HP(a2, e2, k0 + 0.02 + 0.04 * rnd(i + 205))], 0.0025, 0.0018, { N: 10, M: 5, ao: 0.6, shade: 0.7, phase: rnd(i) }));
  }
  const hair = mesh(mergeGeometries(locks), lockM); hair.receiveShadow = false; head.add(hair);   // no self-shadow acne; AO is in the vertex colours
  head.userData.hairMats = [lockM, bulkM];
  return hair;
}

// ---------- rig ----------
export function updateRig(rig, st) {
  const lid = Math.min(1, Math.max(-0.2, st.lid));
  for (const e of rig.eyes) {
    e.up.rotation.x = -1.15 + lid * 1.7;                      // 0.42 (Alto's relaxed default): lid over the top quarter of the iris; 1: closed
    e.lo.rotation.x = 0.62 - 0.3 * (st.squint || 0);
    e.ball.rotation.set(-(st.lookY || 0) * 0.32, (st.lookX || 0) * 0.4 + e.s * 0.13, 0);   // irises follow the outward-turned eye openings
  }
  for (const b of rig.brows) {
    const s = b.userData.s, up = (st.brows || 0) * 0.014 + (st.browsOut || 0) * 0.004 - (st.frown || 0) * 0.006;
    b.position.set(0, up, 0); b.rotation.set(0, 0, s * ((st.frown || 0) * 0.16 - (st.sad || 0) * 0.14 - (st.brows || 0) * 0.04));
  }
}

// soft shading + mouth on the face decal (decal: x = (az/(0.62PI)+0.5)*256, el = 0.2PI - y/256*0.5PI)
const DY = el => (0.2 * Math.PI - el) / (0.5 * Math.PI) * 256, DX = az => (az / (0.62 * Math.PI) + 0.5) * 256;
export function drawMouth(g, st, FW, FH) {
  g.clearRect(0, 0, FW, FH);
  if (!g._base) {
    const c = document.createElement('canvas'); c.width = FW; c.height = FH; const s = c.getContext('2d');
    const ao = s.createLinearGradient(0, 0, 0, DY(0.3)); ao.addColorStop(0, 'rgba(110,60,45,0.35)'); ao.addColorStop(1, 'rgba(110,60,45,0)'); s.fillStyle = ao; s.fillRect(0, 0, FW, DY(0.3));
    for (const sd of [-1, 1]) { const x = DX(sd * 0.6), y = DY(-0.34); const cg = s.createRadialGradient(x, y, 2, x, y, 34); cg.addColorStop(0, 'rgba(240,110,105,0.34)'); cg.addColorStop(1, 'rgba(235,120,110,0)'); s.fillStyle = cg; s.fillRect(x - 36, y - 36, 72, 72); }
    const nt = s.createRadialGradient(128, DY(-0.26), 1, 128, DY(-0.26), 16); nt.addColorStop(0, 'rgba(240,120,110,0.24)'); nt.addColorStop(1, 'rgba(235,125,110,0)'); s.fillStyle = nt; s.fillRect(108, DY(-0.26) - 18, 40, 36);
    const ny = DY(-0.355);
    const ns = s.createRadialGradient(128, ny, 2, 128, ny, 22); ns.addColorStop(0, 'rgba(150,85,70,0.12)'); ns.addColorStop(1, 'rgba(150,85,70,0)'); s.fillStyle = ns; s.fillRect(100, ny - 22, 56, 44);
    for (const sd of [-1, 1]) { s.fillStyle = 'rgba(120,60,50,0.38)'; s.beginPath(); s.ellipse(128 + sd * 8, ny - 4, 3.0, 1.6, sd * 0.45, 0, Math.PI * 2); s.fill(); }
    s.strokeStyle = 'rgba(170,100,85,0.18)'; s.lineWidth = 3; s.beginPath(); s.moveTo(128, ny + 3); s.lineTo(128, DY(-0.49)); s.stroke();   // philtrum hint
    g._base = c;
  }
  g.drawImage(g._base, 0, 0);
  const my = DY(-0.55), open = Math.min(1, st.open || 0), smile = st.smile || 0, sad = st.sad || 0, smirk = st.smirk || 0;
  const hw = 33 + (st.mw || 0) * 7 + smile * 4 - (st.round || 0) * 9;
  g.lineCap = 'round';
  if (open > 0.06) {
    const h = 3 + open * 22;
    g.fillStyle = '#4a1c1c'; g.strokeStyle = '#94524a'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(128 - hw, my - smile * 3); g.quadraticCurveTo(128, my - h * 0.3 - smile * 2, 128 + hw, my - smile * 3 - smirk * 4);
    g.quadraticCurveTo(128, my + h + smile * 3, 128 - hw, my - smile * 3); g.closePath(); g.fill(); g.stroke();
    if (open > 0.25) { g.fillStyle = '#f2ede6'; g.fillRect(128 - hw * 0.55, my - h * 0.12 - smile * 2, hw * 1.1, Math.min(5, h * 0.22)); }
  } else {
    const c = (smile - sad) * 7;
    g.strokeStyle = 'rgba(120,58,50,0.95)'; g.lineWidth = 3.2;
    g.beginPath(); g.moveTo(128 - hw, my - c * 0.5 - 1); g.bezierCurveTo(128 - hw * 0.4, my + c * 0.6 + 3, 128 + hw * 0.4, my + c * 0.6 + 3, 128 + hw + smirk * 2, my - c * 0.7 - smirk * 8); g.stroke();
    g.fillStyle = 'rgba(125,62,52,0.5)'; g.beginPath(); g.arc(128 + hw + smirk * 2 + 1, my - c * 0.4 - smirk * 7, 1.8, 0, Math.PI * 2); g.fill();   // dimple at the smirk end
    const lip = g.createLinearGradient(0, my + 2, 0, my + 12); lip.addColorStop(0, 'rgba(200,110,100,0.28)'); lip.addColorStop(1, 'rgba(200,110,100,0)'); g.fillStyle = lip;
    g.beginPath(); g.ellipse(128 + 3, my + 7, 19, 5.5, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(150,85,70,0.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(128 - 10, my + 14); g.quadraticCurveTo(128, my + 17, 128 + 10, my + 14); g.stroke();   // under-lip shadow
  }
}

// ---------- white wired earbuds ----------
export function buildEarbuds(head) {
  const wm = new THREE.MeshPhysicalMaterial({ color: 0xf2f2f0, roughness: 0.32, clearcoat: 0.4, envMapIntensity: 0.45 });
  const g = new THREE.Group(); head.add(g);
  const join = new THREE.Vector3(0.01, -0.5, 0.15);
  for (const s of [-1, 1]) {
    const b = surf(s * 1.3, -0.2, 0.012);
    const bud = mesh(new THREE.SphereGeometry(0.013, 18, 14), wm); bud.scale.set(0.8, 1, 1); bud.position.copy(b); g.add(bud);
    const stem = mesh(new THREE.CylinderGeometry(0.0042, 0.005, 0.03, 10), wm); stem.position.copy(b).add(new THREE.Vector3(0, -0.02, 0.004)); stem.rotation.x = -0.12; g.add(stem);
    const c = new THREE.CatmullRomCurve3([
      b.clone().add(new THREE.Vector3(0, -0.035, 0.006)), surf(s * 1.12, -0.7, 0.02), new THREE.Vector3(s * 0.12, -0.29, 0.1),
      new THREE.Vector3(s * 0.075, -0.41, 0.145), join.clone().add(new THREE.Vector3(s * 0.004, 0.012, 0))]);
    g.add(mesh(new THREE.TubeGeometry(c, 48, 0.0021, 6, false), wm));
  }
  const sp = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.016, 10), wm); sp.position.copy(join); g.add(sp);
  const tail = new THREE.CatmullRomCurve3([join.clone(), join.clone().add(new THREE.Vector3(0.01, -0.1, 0.01)), join.clone().add(new THREE.Vector3(0.03, -0.2, 0.0))]);
  g.add(mesh(new THREE.TubeGeometry(tail, 20, 0.0023, 6, false), wm));
  return g;
}
