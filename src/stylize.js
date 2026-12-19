// "3D toy stickman" look: big white vinyl head with a drawn, animated face (eyes, lids, brows, lip-sync mouth),
// stylised hair / hood, white neck + white glove hands (body texture), slim limbs. Attached to Rocketbox bones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as ALTO from './altoHead.js';
import { skinMat, skullGeo, deformGeo, buildEyes, buildFeatures, buildHair, buildEarbuds } from './altoHead.js';
import * as BOSS from './bossHead.js';

const R = 0.2;                         // head radius (m)
const HEAD_COL = 0xe2ded6;            // soft off-white: pure white + sun blooms into a glow (user: NO white glow on faces)
const headMat = new THREE.MeshPhysicalMaterial({ color: HEAD_COL, roughness: 0.6, clearcoat: 0.12, clearcoatRoughness: 0.6, envMapIntensity: 0.6 });
const rnd = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function attach(ch, boneName, group, upOff, fwdOff = 0) {
  const b = ch.bones[boneName]; ch.root.updateMatrixWorld(true);
  const q = new THREE.Quaternion(), s = new THREE.Vector3(); b.getWorldQuaternion(q); b.getWorldScale(s);
  const qi = q.clone().invert();
  group.quaternion.copy(qi); group.scale.setScalar(1 / s.x);
  group.position.copy(new THREE.Vector3(0, upOff, fwdOff).applyQuaternion(qi).divideScalar(s.x));
  b.add(group); return group;
}
function mesh(geo, mat, cast = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; }
function stdMat(c, r = 0.7, extra = {}) { return new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra }); }

// ---------- hair / headwear builders (head-local, metres, face looks +Z, head centre at origin) ----------
// ---------- realistic hood: parametric fabric shell around a face opening, draped onto the shoulders ----------
// (phi around the opening axis: 90deg = top of the head, 270deg = under the chin; j: 0 at the rim -> 1 at the back)
const HO = new THREE.Vector3(0, -Math.sin(0.12), Math.cos(0.12));                 // opening axis (face, tilted down)
const HE1 = new THREE.Vector3(1, 0, 0), HE2 = new THREE.Vector3().crossVectors(HO, HE1).negate().normalize();
const HOODCFG = { side: 1.04, top: 0.56, r: 1.12, bot: 0.75, c: [0, 0, 0], s: [1, 1, 1], hem: 0.0105 };
// Alto's roomy hood around the big mop of hair (owner reference): rim above the hair, loose at the face sides, tucked into the collar
export const PIX_HOOD = { side: 1.18, top: -0.02, r: 1.36, bot: 0.25, c: [0, 0.035, -0.03], s: [0.96, 1.06, 0.95], hem: 0.016, ds: Math.PI / 2 };
function hoodAlpha(phi) { const s = Math.sin(phi); return HOODCFG.side - HOODCFG.top * Math.pow(Math.max(0, s), 1.2) + HOODCFG.bot * Math.pow(Math.max(0, -s), 1.6); }   // top of the rim low on the forehead
function hoodPoint(phi, j, r, out = new THREE.Vector3()) {
  const a = hoodAlpha(phi), th = a + j * (Math.PI - a) * 0.985;
  const d = HO.clone().multiplyScalar(Math.cos(th)).addScaledVector(HE1, Math.sin(th) * Math.cos(phi)).addScaledVector(HE2, Math.sin(th) * Math.sin(phi));
  let rr = r;
  rr *= 1 + 0.09 * Math.pow(Math.max(0, d.dot(new THREE.Vector3(0, 0.45, -0.89))), 3);          // soft point at the back
  rr *= 1 + 0.05 * Math.pow(1 - j, 6);                                                          // loose rim stands off the face
  // fabric folds: low-frequency rumples + creases radiating back from the lower rim
  rr += 0.0045 * (Math.sin(9.0 * d.x + 4.0 * d.y + 1.3) + Math.sin(7.0 * d.z - 6.0 * d.y)) * (0.4 + 0.6 * j);
  rr += 0.006 * Math.sin(phi * 11 + j * 2.0) * Math.max(0, -d.y) * (1 - j);
  out.copy(d).multiplyScalar(rr); out.x *= HOODCFG.s[0]; out.y *= HOODCFG.s[1]; out.z *= HOODCFG.s[2];
  // lower part drapes down the neck and onto the upper back / shoulders
  const k = Math.min(1, Math.max(0, (-d.y - 0.2) / 0.8));
  if (k > 0) {
    const back = Math.min(1, Math.max(0, -d.z * 1.6 + 0.15)), front = 1 - back;
    out.x *= 1 + 0.08 * k * back - 0.12 * k * front; out.z *= 1 + 0.2 * k * back - 0.25 * k * front;
    out.y -= (0.03 + 0.09 * back) * k * k;
  }
  out.z += 0.012 * Math.pow(1 - j, 4);                                                           // rim sits a bit forward
  return out.add(new THREE.Vector3(...HOODCFG.c));
}
function hoodGeo(r, NI = 120, NJ = 44) {
  const pos = [], uv = [], idx = [], p = new THREE.Vector3();
  for (let j = 0; j <= NJ; j++) for (let i = 0; i <= NI; i++) {
    const phi = i / NI * Math.PI * 2; hoodPoint(phi, j / NJ, r, p); pos.push(p.x, p.y, p.z); uv.push(i / NI * 6, j / NJ * 3);
  }
  const W = NI + 1;
  for (let j = 0; j < NJ; j++) for (let i = 0; i < NI; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function curveAlong(fn, n) { const pts = []; for (let i = 0; i <= n; i++) pts.push(fn(i / n)); return new THREE.CatmullRomCurve3(pts); }
let _knit = null;
function knitTex() {           // fine fleece/knit bump + slight colour variation
  if (_knit) return _knit;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) for (let x = 0; x < 256; x += 3) { const v = 110 + ((x * 7 + y * 13) % 17) * 3 + Math.random() * 30; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y + ((x / 3) % 2) * 2, 2, 3); }
  for (let k = 0; k < 900; k++) { const v = 90 + Math.random() * 90; g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); _knit = t; return t;
}
function buildHood(g, col) {
  const R1 = R * HOODCFG.r, bump = knitTex();
  const fab = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.93, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x5f8f5a), bumpMap: bump, bumpScale: 0.6, side: THREE.FrontSide });
  const lin = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(0.62), roughness: 0.97, bumpMap: bump, bumpScale: 0.4, side: THREE.BackSide });
  const outer = mesh(hoodGeo(R1), fab); g.add(outer);
  const inner = mesh(hoodGeo(R1 * 0.955), lin, false); g.add(inner);
  // rolled hem along the face opening (thickness of the fabric)
  const hemC = curveAlong(u => { const phi = u * Math.PI * 2; const a = hoodPoint(phi, 0, R1), b = hoodPoint(phi, 0, R1 * 0.955); return a.add(b).multiplyScalar(0.5); }, 140);
  hemC.closed = true;
  g.add(mesh(new THREE.TubeGeometry(hemC, 240, HOODCFG.hem, 10, true), fab));
  // stitched hem line + two centre-panel seams over the top
  const seamM = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(0.72), roughness: 0.9 });
  g.add(mesh(new THREE.TubeGeometry(curveAlong(u => hoodPoint(u * Math.PI * 2, 0.07, R1 * 1.004), 140), 240, 0.0022, 5, true), seamM, false));
  for (const off of [-0.16, 0.16]) g.add(mesh(new THREE.TubeGeometry(curveAlong(u => hoodPoint(Math.PI / 2 + off * (1 - u * 0.5), 0.02 + u * 0.95, R1 * 1.006), 40), 60, 0.0026, 5), seamM, false));
  // drawstrings with metal eyelets and aglets, hanging from the lower rim
  const cord = new THREE.MeshStandardMaterial({ color: 0xe9e5db, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.9, roughness: 0.3 });
  for (const s of [-1, 1]) {
    const phi = HOODCFG.ds !== undefined ? HOODCFG.ds - s * 0.55 : Math.PI * 1.5 + s * 0.62; const e = hoodPoint(phi, 0.02, R1 * 1.01);
    const ring = mesh(new THREE.TorusGeometry(0.008, 0.0028, 8, 16), metal, false); ring.position.copy(e); ring.lookAt(e.clone().multiplyScalar(2)); g.add(ring);
    const pts = [e.clone(), e.clone().add(new THREE.Vector3(-s * 0.012, -0.05, 0.03)), e.clone().add(new THREE.Vector3(-s * 0.018, -0.13, 0.05)), e.clone().add(new THREE.Vector3(-s * 0.014 + s * 0.006, -0.22, 0.055))];
    const cc = new THREE.CatmullRomCurve3(pts); g.add(mesh(new THREE.TubeGeometry(cc, 30, 0.0042, 6), cord));
    const ag = mesh(new THREE.CylinderGeometry(0.0046, 0.0046, 0.026, 8), metal); const end = pts[3]; ag.position.copy(end).add(new THREE.Vector3(0, -0.012, 0)); g.add(ag);
  }
}
function capGeo(r, t0, t1, p0 = 0, pl = Math.PI * 2) { return new THREE.SphereGeometry(r, 40, 20, p0, pl, t0, t1); }
function spikes(g, mat, n, seed, { y = 0.1, spread = 1.2, len = 0.11, rad = 0.035, tilt = 1.9, z = 0.1, ring = R * 0.98 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = -spread / 2 + spread * (i + 0.5) / n + (rnd(seed + i) - 0.5) * 0.12;
    const c = mesh(new THREE.ConeGeometry(rad * (0.8 + 0.4 * rnd(seed + i * 3)), len * (0.75 + 0.5 * rnd(seed + i * 7)), 6), mat);
    c.position.set(Math.sin(a) * ring, y + (rnd(seed + i * 5) - 0.5) * 0.02, Math.cos(a) * ring * (z / 0.1) * 0.95);
    c.rotation.set(tilt + (rnd(seed + i * 9) - 0.5) * 0.3, a, (rnd(seed + i * 11) - 0.5) * 0.5, 'YXZ');
    g.add(c);
  }
}
// thick spiky fringe: solid black hair cap under the hood + two layers of strands hanging over the forehead down to the brows
function fringe(g, mat) {
  const cap = mesh(new THREE.SphereGeometry(R * 1.025, 48, 24, 0, Math.PI * 2, 0, 1.2), mat); cap.scale.set(1, 1.07, 0.96); g.add(cap);
  const onHead = (az, el, r) => new THREE.Vector3(Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r * 1.07, Math.cos(az) * Math.cos(el) * r * 0.96);
  const Y = new THREE.Vector3(0, 1, 0);
  const layers = [[9, 0.52, 0.31, 0.052, 1.08], [7, 0.6, 0.36, 0.045, 0.82]];   // count, base elevation, tip elevation, radius, az spread
  layers.forEach(([n, e0, e1, rad, spread], li) => {
    for (let i = 0; i < n; i++) {
      const az = -spread + 2 * spread * (i + 0.5 * li + 0.25) / n + (rnd(i * 7 + li * 31) - 0.5) * 0.08;
      const sweep = (rnd(i * 13 + li) - 0.5) * 0.22 + az * 0.12;
      const tipEl = e1 - 0.05 * rnd(i * 3 + li * 17) - 0.04 * Math.cos(az * 1.3);
      const b = onHead(az, e0, R * 1.03), t = onHead(az + sweep, tipEl, R * 1.012);
      const d = t.clone().sub(b), h = d.length();
      const cg = new THREE.ConeGeometry(rad * (0.85 + 0.35 * rnd(i * 5 + li * 3)), h, 7); cg.translate(0, h / 2, 0);
      const c = mesh(cg, mat); c.position.copy(b); c.quaternion.setFromUnitVectors(Y, d.normalize());
      c.scale.set(1, 1, 0.7);   // flattened strands lying on the forehead
      g.add(c);
    }
  });
}

const HAIR = {
  alto(g, o) {   // green hood up (real fabric hood) + black spiky fringe + white wired earbuds
    buildHood(g, o.hood || 0x3f6c3c);
    const hair = stdMat(0x141416, 0.82);
    fringe(g, hair);
    // earbuds
    const ear = stdMat(0xf7f7f7, 0.3);
    for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.017, 12, 10), ear); e.position.set(s * R * 0.99, -0.03, 0.035); g.add(e); g.userData['bud' + s] = e; }
  },
  boss(g) {      // grey swept-back hair
    const hm = stdMat(0x9c9a96, 0.6);
    const cap = mesh(capGeo(R * 1.045, 0, Math.PI * 0.5, 0, Math.PI * 2), hm); cap.rotation.x = -0.32; cap.position.set(0, 0.006, -0.012); g.add(cap);
    const pomp = mesh(new THREE.SphereGeometry(R * 0.62, 24, 14), hm); pomp.scale.set(1.25, 0.55, 0.9); pomp.position.set(0, R * 0.86, R * 0.22); pomp.rotation.x = -0.35; g.add(pomp);
    for (const s of [-1, 1]) { const side = mesh(new THREE.SphereGeometry(R * 0.5, 16, 12), hm); side.scale.set(0.35, 0.8, 1.15); side.position.set(s * R * 0.9, R * 0.12, -R * 0.2); g.add(side); }
    const back = mesh(new THREE.SphereGeometry(R * 0.9, 20, 14), hm); back.scale.set(1.05, 0.85, 0.6); back.position.set(0, R * 0.12, -R * 0.55); g.add(back);
    ears(g);
  },
  bob(g, o) {
    const hm = stdMat(o.hairColor || 0x3a2418, 0.55, { side: THREE.DoubleSide });
    const cap = mesh(capGeo(R * 1.07, 0, Math.PI * 0.66, Math.PI * 0.5 + 0.95, Math.PI * 2 - 1.9), hm); g.add(cap);
    const top = mesh(capGeo(R * 1.07, 0, Math.PI * 0.27), hm); g.add(top);
    const fr = mesh(new THREE.SphereGeometry(R * 0.7, 20, 12), hm); fr.scale.set(1.35, 0.42, 0.7); fr.position.set(0.02, R * 0.7, R * 0.5); fr.rotation.set(0.5, 0, -0.12); g.add(fr);
  },
  short(g, o) {
    const hm = stdMat(o.hairColor || 0x2a1d14, 0.6);
    const cap = mesh(capGeo(R * 1.035, 0, Math.PI * 0.42), hm); cap.rotation.x = -0.25; g.add(cap);
    const back = mesh(new THREE.SphereGeometry(R * 0.95, 20, 14), hm); back.scale.set(1.0, 0.8, 0.55); back.position.set(0, R * 0.1, -R * 0.5); g.add(back);
    ears(g);
  },
  spiky(g, o) {
    HAIR.short(g, o); spikes(g, stdMat(o.hairColor || 0x111111, 0.6), 6, o.seed || 1, { y: R * 0.8, spread: 1.6, len: 0.09, rad: 0.035, tilt: 1.35, ring: R * 0.6 });
  },
  cap(g, o) {
    const cm = stdMat(o.capColor || 0xc83a2c, 0.6);
    const c = mesh(capGeo(R * 1.06, 0, Math.PI * 0.43), cm); c.rotation.x = -0.12; g.add(c);
    const brim = mesh(new THREE.CylinderGeometry(R * 0.75, R * 0.75, 0.012, 24, 1, false, -Math.PI / 2, Math.PI), cm); brim.position.set(0, R * 0.42, R * 0.78); brim.rotation.x = 0.12; brim.scale.set(1, 1, 0.8); g.add(brim);
    ears(g);
  },
  bun(g, o) {
    HAIR.short(g, o); const b = mesh(new THREE.SphereGeometry(R * 0.38, 16, 12), stdMat(o.hairColor || 0x6b4226, 0.6)); b.position.set(0, R * 0.95, -R * 0.45); g.add(b);
  },
  long(g, o) {
    const hm = stdMat(o.hairColor || 0xc9a45c, 0.55, { side: THREE.DoubleSide });
    const cap = mesh(capGeo(R * 1.06, 0, Math.PI * 0.8, Math.PI * 0.5 + 0.9, Math.PI * 2 - 1.8), hm); cap.scale.set(1, 1.05, 1); g.add(cap);
    const top = mesh(capGeo(R * 1.06, 0, Math.PI * 0.3), hm); g.add(top);
  },
  bald(g) { ears(g); },
};
function ears(g) { for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(R * 0.2, 14, 10), headMat); e.scale.set(0.45, 1, 0.75); e.position.set(s * R * 0.98, -R * 0.08, 0); g.add(e); } }

// ---------- face ----------
const FW = 256, FH = 256;
const PHI_W = Math.PI * 0.62, TH0 = Math.PI * 0.3, TH_L = Math.PI * 0.5;
function drawFace(g, st) {
  g.clearRect(0, 0, FW, FH);
  const ink = '#1a1a1c'; g.lineCap = 'round'; g.lineJoin = 'round';
  const ex = 50, ey = 106 - (st.eyeUp || 0), ew = st.eyeW || 25, eh = st.eyeH || 27;
  const lookX = (st.lookX || 0) * 9, lookY = -(st.lookY || 0) * 7;
  for (const s of [-1, 1]) {
    const cx = 128 + s * ex, cy = ey;
    // lid line height: 0 = wide open, 1 = closed
    const lid = Math.min(1, Math.max(0, (st.lid ?? 0.4) - (st.wide || 0) * 0.5 + (st.squint || 0) * 0.25 + (st.blink || 0)));
    const lidY = cy - eh + 2 * eh * lid * (s > 0 ? 1 : 1) + (st.lidTilt || 0) * s;
    g.save(); g.beginPath(); g.ellipse(cx, cy, ew, eh, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#ffffff'; g.fillRect(cx - ew, lidY, ew * 2, eh * 2);
    g.fillStyle = ink; g.beginPath(); g.arc(cx + lookX, cy + 5 + lookY, ew * 0.44, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx + lookX + 4, cy + lookY, 3, 0, Math.PI * 2); g.fill();
    g.restore();
    // outline of the visible part + lid line
    g.save(); g.beginPath(); g.rect(cx - ew - 6, lidY, ew * 2 + 12, eh * 2 + 8); g.clip();
    g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.ellipse(cx, cy, ew, eh, 0, 0, Math.PI * 2); g.stroke(); g.restore();
    if (lid > 0.02) { const hw = ew * Math.sqrt(Math.max(0, 1 - ((lidY - cy) / eh) ** 2)); g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.moveTo(cx - hw - 2, lidY); g.lineTo(cx + hw + 2, lidY); g.stroke(); }
    // brows
    const bY = cy - eh - 16 - (st.brows || 0) * 12 - (st.browsOut || 0) * 4;
    const inner = (st.frown || 0) * 10 - (st.brows || 0) * 6 - (st.sad || 0) * 6;   // + = angry (inner end down)
    g.strokeStyle = st.browCol || ink; g.lineWidth = st.browW || 9;
    g.beginPath(); g.moveTo(cx - s * 24, bY + inner + (st.browTilt || 0) * s); g.quadraticCurveTo(cx, bY - 5, cx + s * 24, bY + 3 - (st.browsOut || 0) * 4); g.stroke();
  }
  // wrinkles (boss)
  if (st.wrinkles) {
    g.strokeStyle = 'rgba(60,55,50,0.55)'; g.lineWidth = 2.5;
    for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(98, 42 - i * 9); g.quadraticCurveTo(128, 37 - i * 9, 158, 42 - i * 9); g.stroke(); }
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 36, 140); g.quadraticCurveTo(128 + s * 50, 146, 128 + s * 64, 138); g.stroke(); }
  }
  // nose hint
  g.strokeStyle = 'rgba(40,36,34,0.55)'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(124, 150); g.quadraticCurveTo(131, 156, 136, 150); g.stroke();
  // mouth
  const my = 184, open = Math.min(1, st.open || 0), wide = st.mw ?? 0, smile = st.smile || 0, sad = st.sad || 0, smirk = st.smirk || 0;
  const hw = 20 + wide * 8 + smile * 6 - (st.round || 0) * 8;
  if (open > 0.06) {
    const h = 4 + open * 26;
    g.fillStyle = '#3a1418'; g.strokeStyle = ink; g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(128 - hw, my - smile * 4); g.quadraticCurveTo(128, my - h * 0.35 - smile * 2, 128 + hw, my - smile * 4 - smirk * 6);
    g.quadraticCurveTo(128, my + h + smile * 4, 128 - hw, my - smile * 4); g.closePath(); g.fill(); g.stroke();
    if (open > 0.3) { g.fillStyle = '#e8726f'; g.beginPath(); g.ellipse(128, my + h * 0.55, hw * 0.45, h * 0.22, 0, 0, Math.PI * 2); g.fill(); }
    if (open > 0.25) { g.fillStyle = '#fff'; g.fillRect(128 - hw * 0.55, my - h * 0.1 - smile * 2, hw * 1.1, Math.min(6, h * 0.25)); }
  } else {
    g.strokeStyle = ink; g.lineWidth = 5;
    const c = (smile - sad) * 12;
    g.beginPath(); g.moveTo(128 - hw, my - c * 0.5); g.quadraticCurveTo(128, my + c, 128 + hw, my - c * 0.5 - smirk * 9); g.stroke();
  }
  // moustache (boss) drawn last, over the upper lip
  if (st.moustache) {
    g.fillStyle = st.moustache; g.strokeStyle = 'rgba(70,68,64,0.9)'; g.lineWidth = 2;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128, 163); g.bezierCurveTo(128 + s * 14, 156, 128 + s * 34, 160, 128 + s * 38, 176 - open * 3); g.bezierCurveTo(128 + s * 26, 172, 128 + s * 12, 172, 128, 170); g.closePath(); g.fill(); g.stroke(); }
  }
}

export function stylize(ch, cfg = {}) {
  ch.root.scale.setScalar(cfg.bodyScale ?? 0.95);   // shorter body under a bigger head
  // hide realistic head + hair
  ch.mats.skin.visible = false; ch.mats.hair.visible = false;
  const head = new THREE.Group(); attach(ch, 'Bip01_Head', head, cfg.up ?? (cfg.pixar && !cfg.toyFace ? 0.12 : 0.14), cfg.fwd ?? 0.015);
  const pixHair = !!cfg.pixar, pix = pixHair && !cfg.toyFace;   // Alto: animated-feature hair + hood (+ skin face with 3D eyes unless toyFace: the drawn toy face)
  const bh = !!cfg.bossHead, mod = pix ? ALTO : bh ? BOSS : null;   // businessman: sculpted vinyl head from the owner's reference
  const skull = pix ? mesh(skullGeo(), skinMat) : bh ? mesh(BOSS.skullGeo(), BOSS.headMat) : mesh(new THREE.SphereGeometry(R, 48, 32), headMat); if (!mod) skull.scale.set(1, 1.07, 0.96); head.add(skull);
  // face decal
  const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH; const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const fm = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, envMapIntensity: 0.6, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  const fg = new THREE.SphereGeometry(R * 1.003, mod ? 150 : 40, mod ? 110 : 24, Math.PI / 2 - PHI_W / 2, PHI_W, TH0, TH_L);
  const face = new THREE.Mesh(mod ? mod.deformGeo(fg) : fg, fm);
  if (!mod) face.scale.copy(skull.scale); face.renderOrder = 2; head.add(face);
  let rig = null;
  if (pixHair) {
    const H0 = { ...HOODCFG }; Object.assign(HOODCFG, PIX_HOOD); buildHood(head, cfg.hood || 0x3f6c3c); Object.assign(HOODCFG, H0);
    buildHair(head, mergeGeometries); buildEarbuds(head); if (pix) rig = { eyes: buildEyes(head), ...buildFeatures(head) };
  } else if (bh) {
    BOSS.buildHair(head, mergeGeometries); rig = { eyes: BOSS.buildEyes(head), ...BOSS.buildFeatures(head, mergeGeometries) };
  } else (HAIR[cfg.hair || 'short'] || HAIR.short)(head, cfg);
  // neck
  const neck = new THREE.Group(); attach(ch, 'Bip01_Neck', neck, 0.03, 0.0);
  const nk = mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.16, 16), pix ? skinMat : headMat); nk.position.y = 0.02; neck.add(nk);
  if (pixHair) { const cord = mesh(new THREE.TorusGeometry(0.052, 0.0028, 6, 32), new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.6 })); cord.rotation.x = Math.PI / 2 - 0.35; cord.position.set(0, -0.045, 0.008); neck.add(cord); }
  // slim limbs ("stickman" proportions) — cross-section scale only, keep bone lengths
  const thin = cfg.thin ?? 0.82;
  for (const n of ['Bip01_L_UpperArm', 'Bip01_R_UpperArm', 'Bip01_L_Thigh', 'Bip01_R_Thigh']) { const b = ch.bones[n]; if (b) b.userData.thin = thin; }
  const base = { lid: cfg.lid ?? 0.3, browCol: cfg.browCol, browW: cfg.browW, moustache: cfg.moustache, wrinkles: cfg.wrinkles, smirk: cfg.smirk || 0, smile: cfg.smile || 0 };
  ch.sty = { head, face, g, tex, base, cfg, last: '', rig, mod };
  if (rig) { mod.updateRig(rig, base); mod.drawMouth(g, base, FW, FH); } else drawFace(g, base); tex.needsUpdate = true;
  return ch;
}

// face state from the generic face params used by the story (same keys as the morph rig)
export function styFace(ch, t, f = {}) {
  const S = ch.sty; if (!S) return;
  const seed = ch.seed || 1.7, per = 3.1, k = Math.floor((t + seed) / per);
  const jitter = Math.abs((Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453) % 1);
  const bt = (t + seed) - k * per - jitter * 1.4;
  let blink = bt > 0 && bt < 0.16 ? Math.sin(bt / 0.16 * Math.PI) : 0;
  if (f.blink !== undefined) blink = Math.max(blink, f.blink);
  const v = f.vis || {};
  const open = Math.min(1, (v.aa || 0) * 1.5 + (v.O || 0) * 1.4 + (v.E || 0) * 1.0 + (v.I || 0) * 0.7 + (v.U || 0) * 0.9 + (f.jaw || 0));
  const st = { ...S.base, blink, open, mw: (v.E || 0) * 1.2 + (v.I || 0) * 1.5 - (v.PP || 0), round: (v.O || 0) * 1.6 + (v.U || 0) * 2,
    smile: Math.max(S.base.smile, f.smile || 0), sad: f.sad || 0, frown: f.frown || 0, brows: f.brows || 0, browsOut: f.browsOut || 0,
    wide: f.wide || 0, squint: f.squint || 0, lookX: f.lookX || 0, lookY: f.lookY || 0, smirk: S.base.smirk * (1 - open) };
  if (st.wide > 0) st.lid = Math.max(0, st.lid - st.wide * 0.6);
  if (S.rig) S.mod.updateRig(S.rig, st);
  const key = JSON.stringify(S.rig ? { o: st.open, mw: st.mw, r: st.round, s: st.smile, sd: st.sad, sm: st.smirk } : st, (kk, x) => typeof x === 'number' ? Math.round(x * 40) / 40 : x);
  if (key === S.last) return; S.last = key;
  if (S.rig) S.mod.drawMouth(S.g, st, FW, FH); else drawFace(S.g, st); S.tex.needsUpdate = true;
}

// apply slim limbs after the mixer pose (scale is not animated by the clips, but mixer resets it each update)
export function styBones(ch) {
  if (!ch.sty) return;
  for (const n of ['Bip01_L_UpperArm', 'Bip01_R_UpperArm', 'Bip01_L_Thigh', 'Bip01_R_Thigh']) {
    const b = ch.bones[n]; if (!b || !b.userData.thin) continue; const k = b.userData.thin; b.scale.set(1, k, k);
  }
}

// pedestrian variety
const PED_HAIR = ['short', 'bob', 'cap', 'spiky', 'bun', 'long', 'short', 'bald', 'cap', 'short'];
const PED_COL = [0x1d1712, 0x4a2d1a, 0x2a2a2a, 0xb8894a, 0x6b4226, 0x8a8a88, 0x1a1a1a];
const CAP_COL = [0xc83a2c, 0x2b5fae, 0x2f2f33, 0xe3b23c, 0x3f7a4a];
export function pedStyle(i, fem) {
  const hair = fem ? ['bob', 'long', 'bun', 'long', 'bob'][i % 5] : PED_HAIR[i % PED_HAIR.length];
  return { hair, hairColor: PED_COL[(i * 3) % PED_COL.length], capColor: CAP_COL[i % CAP_COL.length], seed: i + 1, lid: [0.1, 0.3, 0.2, 0.45][i % 4], smile: (i % 3) * 0.2 };
}
