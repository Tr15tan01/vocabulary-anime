// "3D toy stickman" look: big white vinyl head with a drawn, animated face (eyes, lids, brows, lip-sync mouth),
// stylised hair / hood, white neck + white glove hands (body texture), slim limbs. Attached to Rocketbox bones.
import * as THREE from 'three';

const R = 0.2;                         // head radius (m)
const HEAD_COL = 0xf2f0eb;
const headMat = new THREE.MeshPhysicalMaterial({ color: HEAD_COL, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.2, sheenColor: new THREE.Color(0xffffff) });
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
// sphere with an elliptical face opening (hood)
function hoodGeo(r) {
  const src = new THREE.SphereGeometry(r, 64, 40).toNonIndexed(); const P = src.attributes.position, N = src.attributes.normal, keep = [], kn = [];
  const c = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {
    c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(new THREE.Vector3().fromBufferAttribute(P, i + k)); c.normalize();
    const ax = Math.atan2(c.x, c.z), ay = Math.asin(c.y);
    const open = (ax / 0.98) ** 2 + ((ay + 0.12) / 0.92) ** 2 < 1 || c.y < -0.8 || (c.y < -0.45 && c.z > -0.2);
    if (open) continue;
    for (let k = 0; k < 3; k++) { keep.push(P.getX(i + k), P.getY(i + k), P.getZ(i + k)); kn.push(N.getX(i + k), N.getY(i + k), N.getZ(i + k)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(kn, 3)); return g;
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
const HAIR = {
  alto(g, o) {   // green hood up + black spiky fringe + white wired earbuds
    const hood = stdMat(o.hood || 0x3d6a3a, 0.85, { side: THREE.DoubleSide });
    for (const [r, c] of [[R * 1.15, hood], [R * 1.07, stdMat(0x2c4f2a, 0.9, { side: THREE.DoubleSide })]]) {
      const m = mesh(hoodGeo(r), c); m.position.set(0, 0.01, -0.02); m.scale.set(1.0, 1.04, 1.04); g.add(m);
    }
    const hair = stdMat(0x121214, 0.55);
    spikes(g, hair, 7, 3, { y: R * 0.62, spread: 1.5, len: 0.12, rad: 0.04, tilt: 2.25, ring: R * 0.86 });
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
  const head = new THREE.Group(); attach(ch, 'Bip01_Head', head, cfg.up ?? 0.14, cfg.fwd ?? 0.015);
  const skull = mesh(new THREE.SphereGeometry(R, 48, 32), headMat); skull.scale.set(1, 1.07, 0.96); head.add(skull);
  // face decal
  const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH; const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const fm = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  const face = new THREE.Mesh(new THREE.SphereGeometry(R * 1.003, 40, 24, Math.PI / 2 - PHI_W / 2, PHI_W, TH0, TH_L), fm);
  face.scale.copy(skull.scale); face.renderOrder = 2; head.add(face);
  (HAIR[cfg.hair || 'short'] || HAIR.short)(head, cfg);
  // neck
  const neck = new THREE.Group(); attach(ch, 'Bip01_Neck', neck, 0.03, 0.0);
  const nk = mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.16, 16), headMat); nk.position.y = 0.02; neck.add(nk);
  // slim limbs ("stickman" proportions) — cross-section scale only, keep bone lengths
  const thin = cfg.thin ?? 0.82;
  for (const n of ['Bip01_L_UpperArm', 'Bip01_R_UpperArm', 'Bip01_L_Thigh', 'Bip01_R_Thigh']) { const b = ch.bones[n]; if (b) b.userData.thin = thin; }
  const base = { lid: cfg.lid ?? 0.3, browCol: cfg.browCol, browW: cfg.browW, moustache: cfg.moustache, wrinkles: cfg.wrinkles, smirk: cfg.smirk || 0, smile: cfg.smile || 0 };
  ch.sty = { head, face, g, tex, base, cfg, last: '' };
  drawFace(g, base); tex.needsUpdate = true;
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
  const key = JSON.stringify(st, (kk, x) => typeof x === 'number' ? Math.round(x * 40) / 40 : x);
  if (key === S.last) return; S.last = key;
  drawFace(S.g, st); S.tex.needsUpdate = true;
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
