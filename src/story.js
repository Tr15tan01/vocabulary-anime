// Shot plan for "THE WALLET" — every shot: camera (deterministic of time) + acting + world state
import * as THREE from 'three';

let TL, VIS, C;              // timeline, visemes, ctx
export let DURATION = 123.0;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };   // smootherstep
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const vl = (a, b, k) => a.clone().lerp(b, k);
const wrap = (x, a, b) => a + ((((x - a) % (b - a)) + (b - a)) % (b - a));

const SIDE = 0.15;           // sidewalk height
const UPPER = /Spine|Neck|Head|Clavicle|Arm|Forearm|Hand|Finger|Eye|Jaw|Lip|Mouth|Tongue|Masseter|Caninus|Cheek|Brow|Nose|Upperlip/;

// --------------------------------------------------------------------------------------------
export async function init(ctx) {
  C = ctx;
  TL = await (await fetch('/src/timeline.json')).json();
  VIS = await (await fetch('/voice/visemes.json')).json();
  DURATION = TL.duration;
  const cl = ctx.clips;
  // strip root motion (Bip01 forward drift) from locomotion clips -> in place; true ground speed into WALKV
  for (const [n, c] of Object.entries(cl)) {
    if (!/walk|run/.test(n)) continue;
    const tr = c.tracks.find(t => t.name === 'Bip01.position'); if (!tr) continue;
    const v = tr.values, k = v.length / 3, d = v[(k - 1) * 3 + 2] - v[2];
    if (Math.abs(d) < 5) continue;
    for (let i = 0; i < k; i++) v[i * 3 + 2] -= d * (tr.times[i] - tr.times[0]) / (tr.times[k - 1] - tr.times[0]);
    WALKV[n] = d / 100 / c.duration * BODY_S;   // characters are scaled (big-head toy proportions)
  }
  RUNV = WALKV.m_run_fast_01;
  console.log('[S] speeds ' + Object.entries(WALKV).map(([a, b]) => a + ':' + b.toFixed(2)).join(' '));
  // upper/lower sub-clips for layered blending
  for (const [n, c] of Object.entries({ ...cl })) {
    cl[n + '|U'] = new THREE.AnimationClip(n + '|U', c.duration, c.tracks.filter(t => UPPER.test(t.name.split('.')[0])));
    cl[n + '|L'] = new THREE.AnimationClip(n + '|L', c.duration, c.tracks.filter(t => !UPPER.test(t.name.split('.')[0])));
  }
  // pedestrian config
  ctx.pedCfg = ctx.peds.map((p, i) => {
    const lanes = [[10.1, -1], [13.2, 1], [-10.3, 1], [-13.1, -1]];
    const [z, dir] = lanes[i % 4];
    const fem = /Female/.test(p.name);
    const walks = fem ? ['f_walk_neutral_01', 'f_walk_stroll_01', 'f_walk_neutral_02', 'f_walk_cool_01'] : ['m_walk_neutral_01', 'm_walk_stroll_01', 'm_walk_cool_01', 'm_walk_neutral_02'];
    return { z: z + ((i * 37) % 7 - 3) * 0.12, dir, v: 1.15 + ((i * 13) % 5) * 0.08, off: i * 23.7 % 110, clip: walks[i % 4], fem };
  });
  ctx.sun.shadow.camera.near = 1; ctx.sun.shadow.camera.far = 400;
}

let RUNV = 5.4;
export const BODY_S = 0.95;
const WALKV = { m_walk_neutral_01: 1.45, m_walk_neutral_02: 1.4, m_walk_cool_01: 1.3, m_walk_fast_01: 1.85, m_walk_stroll_01: 1.05, m_walk_stroll_02: 1.05, m_walk_slow_01: 0.9, f_walk_neutral_01: 1.3, f_walk_neutral_02: 1.3, f_walk_stroll_01: 1.0, f_walk_cool_01: 1.25, f_walk_fast_01: 1.7, m_run_fast_01: 5.4, m_run_fast_02: 5.4, m_run_neutral_01: 3.8 };

// ---------------- speech ----------------
function speaking(sp, t) {
  t = toRender(t);
  for (const L of TL.lines) if (L.sp === sp && t >= L.start && t <= L.end) {
    const fr = VIS[L.id][Math.min(VIS[L.id].length - 1, Math.max(0, Math.floor((t - L.start) * 60 + 1)))];
    const [o, cen, lo, hi] = fr;
    const k = 0.95;
    const vis = {
      aa: o * 0.6 * (lo > 0.3 ? 1 : 0.55) * k, O: o * 0.45 * (cen < 1300 ? 1 : 0.25) * k, E: o * 0.35 * (cen > 1700 ? 1 : 0.35) * k,
      I: o * 0.25 * (cen > 2400 ? 1 : 0) * k, U: o * 0.2 * (cen < 900 ? 1 : 0) * k, SS: hi > 0.3 ? 0.35 * (1 - o) : 0, PP: o < 0.06 ? 0.25 : 0,
    };
    return { vis, o, line: L, u: (t - L.start) / (L.end - L.start) };
  }
  return null;
}
// story time-warp: shots are authored in "old" time; voices live in "new" (render) time
function pw(t, a, b) { const W = TL.warp; if (!W) return t; if (t <= W[0][a]) return t - W[0][a] + W[0][b];
  for (let i = 1; i < W.length; i++) if (t <= W[i][a]) { const k = (t - W[i - 1][a]) / Math.max(1e-6, W[i][a] - W[i - 1][a]); return W[i - 1][b] + k * (W[i][b] - W[i - 1][b]); }
  const L = W[W.length - 1]; return t - L[a] + L[b]; }
export function toStory(tn) { return pw(tn, 1, 0); }
export function toRender(to) { return pw(to, 0, 1); }
function lineById(id) { return TL.lines.find(l => l.id === id); }

// ---------------- character acting ----------------
function show(...chs) { for (const c of chs) c.root.visible = true; }
function put(ch, x, y, z, yaw) { ch.root.position.set(x, y, z); ch.root.rotation.set(0, yaw, 0); }
function yawTo(fx, fz, tx, tz) { return Math.atan2(tx - fx, tz - fz); }
function headTo(ch, tx, ty, tz, max = 1.0) {
  const p = ch.root.position, yaw = ch.root.rotation.y;
  let d = Math.atan2(tx - p.x, tz - p.z) - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
  const dist = Math.hypot(tx - p.x, tz - p.z); const pitch = -Math.atan2(ty - (p.y + 1.62), dist);
  return { headYaw: clamp(d, -max, max), headPitch: clamp(pitch, -0.5, 0.6) };
}
// layers helpers
const L1 = (n, time, w = 1, extra = {}) => ({ clip: C.clips[n], time, weight: w, ...extra });
function idleLayers(ch, t, base = 'm_idle_breathe_01', g = null, gw = 0, gt = t) {
  const ls = [L1(base, t + (ch.seed || 0) * 3, 1)];
  if (g && gw > 0) { ls[0] = L1(base + '|L', t + (ch.seed || 0) * 3, 1); ls.push(L1(base + '|U', t + (ch.seed || 0) * 3, 1 - gw)); ls.push(L1(g + '|U', gt, gw)); }
  return ls;
}
function walkLayers(clip, dist, g = null, gw = 0, gt = 0) {
  const v = WALKV[clip] || 1.4; const time = dist / v;
  if (!g || gw <= 0) return [L1(clip, time, 1)];
  return [L1(clip + '|L', time, 1), L1(clip + '|U', time, 1 - gw), L1(g + '|U', gt, gw)];
}
function act(ch, t, layers, face = {}, add = {}) {
  ch.pose(layers);
  const s = speaking(ch === C.alto ? 'alto' : ch === C.boss ? 'boss' : ch === C.recep ? 'recep' : '-', t);
  if (s) { face = { ...face, vis: s.vis }; }
  ch.faceAnim(C._tr ?? t, face);   // blinks + breathing on the real clock (story time may be stretched)
  ch.bonesAdd(C._tr ?? t, add);
  return s;
}
// talking body: gesture while speaking, listening otherwise
function talkBody(ch, t, sp, base, talkClip, listenClip, opt = {}) {
  const s = speaking(sp, t);
  let gw = 0;
  // smooth gesture weight around speech
  const tr = toRender(t); for (const L of TL.lines) if (L.sp === sp) { gw = Math.max(gw, sm((tr - L.start + 0.3) / 0.4) * (1 - sm((tr - L.end - 0.1) / 0.5))); }
  gw *= opt.gmax ?? 0.85;
  const lw = (opt.lmax ?? 0.5) * (1 - gw);
  const ls = [L1(base + '|L', t + (ch.seed || 0) * 2, 1), L1(base + '|U', t + (ch.seed || 0) * 2, Math.max(0.001, 1 - gw - lw)), L1(talkClip + '|U', t * (opt.speed || 1) + (opt.toff || 0), Math.max(0.001, gw))];
  if (listenClip) ls.push(L1(listenClip + '|U', t + 1.3, Math.max(0.001, lw)));
  return ls;
}

// ---------------- props ----------------
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
function boneWorld(ch, name, off = [0, 0, 0]) { const b = ch.bones[name]; ch.root.updateMatrixWorld(true); return b.localToWorld(new THREE.Vector3(...off)); }
function phonesOn(mode, ch = C.alto, extra = {}) {
  const P = C.phones; P.visible = true;
  const yaw = ch.root.rotation.y;
  if (mode === 'head') {
    const h = boneWorld(ch, 'Bip01_Head', [9, 0, 0]);
    P.position.copy(h).add(V(0, 0.035, 0)); P.rotation.set(0, yaw, 0, 'YXZ'); P.scale.setScalar(1.02);
  } else if (mode === 'neck') {
    const n = boneWorld(ch, 'Bip01_Neck', [0, 0, 0]);
    const fwd = V(Math.sin(yaw), 0, Math.cos(yaw));
    P.position.copy(n).addScaledVector(fwd, 0.035).add(V(0, -0.04, 0)); P.rotation.set(-1.25, yaw, 0, 'YXZ'); P.scale.setScalar(1.25);
  } else if (mode === 'world') { P.position.copy(extra.pos); P.rotation.set(extra.rx || 0, extra.ry || 0, extra.rz || 0); P.scale.setScalar(1.15); }
}
function inHand(obj, ch, hand = 'R', off = [9, 1.5, hand === 'R' ? 3 : -3], rot = [0, 0, 0]) {
  const b = ch.bones['Bip01_' + hand + '_Hand']; ch.root.updateMatrixWorld(true);
  obj.visible = true; obj.position.copy(b.localToWorld(V(...off)));
  b.getWorldQuaternion(_q); obj.quaternion.copy(_q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)));
}

// CCD reach: bend chain so that end bone reaches target (world), weight w
function reachIK(ch, endName, chain, target, w = 1, iters = 4) {
  if (w <= 0.001) return;
  const end = ch.bones[endName]; const bp = new THREE.Vector3(), ep = new THREE.Vector3(), bq = new THREE.Quaternion(), pq = new THREE.Quaternion();
  for (let it = 0; it < iters; it++) for (const n of chain) {
    const b = ch.bones[n]; ch.root.updateMatrixWorld(true);
    b.getWorldPosition(bp); end.getWorldPosition(ep);
    const a = ep.clone().sub(bp).normalize(), c = target.clone().sub(bp).normalize();
    const qw = new THREE.Quaternion().setFromUnitVectors(a, c); qw.slerp(new THREE.Quaternion(), 1 - w * 0.7);
    b.getWorldQuaternion(bq); b.parent.getWorldQuaternion(pq);
    const nw = qw.multiply(bq); b.quaternion.copy(pq.invert().multiply(nw));
  }
  ch.root.updateMatrixWorld(true);
}

// ---------------- world state ----------------
function streetWorld(t, center, opt = {}) {
  const c = C;
  c.street.group.visible = true; c.inter.group.visible = !!opt.interiors;
  // traffic
  for (const car of c.traffic) {
    const L = car.userData.lane; const s = car.userData.off + L.v * t;
    const x = L.dir > 0 ? wrap(-170 + s, -170, 340) : wrap(330 - s, -170, 340);
    car.position.set(x, 0, L.c); car.rotation.y = L.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    car.userData.body.position.y = Math.sin(s * 1.7 + car.userData.off) * 0.008;
    c.spinWheels(car, s); c.setBrake(car, 0);
    car.visible = !(opt.hideNear && Math.abs(x - opt.hideNear.x) < opt.hideNear.r && Math.abs(L.c - opt.hideNear.z) < 3);
  }
  for (const car of c.crossQueue) { car.userData.body.position.y = Math.sin(t * 38 + car.userData.queue) * 0.004; c.setBrake(car, 0.55); car.visible = !opt.noQueue; }
  c.braker.visible = false; c.ferrari.visible = false; c.bike.visible = false;
  // traffic lights: avenue green, cross red, ped walk
  for (const tl of c.street.tlights) { const [r, y, g] = tl.userData.lamps; const avenue = Math.abs(tl.rotation.y) < 0.1 || Math.abs(Math.abs(tl.rotation.y) - Math.PI) < 0.1; r.emissiveIntensity = avenue ? 0 : 4; g.emissiveIntensity = avenue ? 4 : 0; y.emissiveIntensity = 0; }
  // pedestrians around center
  c.peds.forEach((p, i) => {
    const cf = c.pedCfg[i];
    if (opt.noPeds || (opt.pedCount !== undefined && i >= opt.pedCount)) { p.root.visible = false; return; }
    const span = opt.pedSpan || 46;
    const d = cf.off + cf.v * t * cf.dir;
    const x = center.x + wrap(d - center.x * 0, -span, span);
    let z = cf.z;
    const y = (Math.abs(x - c.CROSS_X) < c.CROSS_HALF && Math.abs(z) > 8) || Math.abs(z) < 8 ? 0.02 : SIDE;
    if (opt.avoid && opt.avoid.some(a => Math.hypot(x - a[0], z - a[1]) < (a[2] || 1.0))) { p.root.visible = false; return; }
    p.root.visible = true;
    put(p, x, y, z, cf.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    p.pose([L1(cf.clip, (t * cf.v + cf.off) / (WALKV[cf.clip] || 1.3), 1)]);
  });
  // sun + shadow frustum around the action
  const f = opt.focus || center;
  const size = opt.shadow || 26;
  const sc = c.sun.shadow.camera; sc.left = -size; sc.right = size; sc.top = size; sc.bottom = -size; sc.updateProjectionMatrix();
  c.sun.target.position.copy(f); c.sun.position.copy(f).addScaledVector(c.SUN_DIR, 150);
  c.sun.intensity = opt.sunI ?? 2.6; c.hemi.intensity = 0.32; c.inOffice = false;
}
function interiorWorld(t, where, opt = {}) {
  streetWorld(t, V(150, 0, -10), { ...opt, interiors: true, noPeds: where === 'office', shadow: opt.shadow || 14, focus: opt.focus });
  C.inter.group.visible = true;
}

// ---------------- camera ----------------
function camSet(pos, look, fov = 40, roll = 0) {
  // toy heads are ~1.7x bigger than the old realistic ones: widen tight close-ups by backing the camera off along its line
  const d = pos.distanceTo(look), hv = 2 * d * Math.tan(fov * Math.PI / 360), k = Math.max(1 + 0.75 * clamp((1.3 - hv) / 1.0), 0.95 / Math.max(0.05, hv));
  if (k > 1.001) pos = look.clone().add(pos.clone().sub(look).multiplyScalar(k));
  const cam = C.camera; cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(look);
  if (roll) cam.rotateZ(roll);
  cam.fov = fov; cam.near = pos.y > 60 ? 0.5 : 0.05; cam.far = 3000; cam.updateProjectionMatrix();
}
function orbit(center, r, h, ang, lookH = 0) { return [V(center.x + Math.sin(ang) * r, center.y + h, center.z + Math.cos(ang) * r), V(center.x, center.y + lookH, center.z)]; }
function postP(p) { postP0(p); C.post.params.warm *= 0.4; if (!C.inOffice && !C.inLobby) C.post.params.exposure *= 0.74; if (C.inOffice) { const P = C.post.params; P.sat *= 0.9; P.warm *= 0.45; P.exposure *= 1.06; } }
function postP0(p) { Object.assign(C.post.params, { focus: 10, aperture: 0, tilt: 0, tiltCenter: 0.5, mblur: 1, bloom: 0.5, exposure: 0.86, sat: 1.16, warm: 0.03, vignette: 0.26, fade: 0, flash: 0, mono: 0, contrast: 1.08, lift: 0 }, p); }
function dofTo(target, ap = 0.8) { C.post.params.focus = C.camera.position.distanceTo(target); C.post.params.aperture = ap; }

// =============================== STREET ACTION (scene 1-3) ===============================
const AX = t => 10 + 1.45 * t;          // alto walking x (scene 1)
const BX = t => 18.5 + 1.38 * t;        // boss walking x (scene 1-2)
const AZ = 11.7, BZ = 11.2;
const DROP_T = 7.82;                    // wallet slips
const WALLET_X = BX(DROP_T) - 0.3;
const PLZ = { bx: 104.6, bz: 15.4, ax: 103.4, az: 13.5 };   // scene 3 positions (plaza front)

function walletFall(t) {           // world-space wallet trajectory after the drop (t = world time)
  const u = t - DROP_T;
  const p0 = V(WALLET_X + 0.3, 0.98, BZ - 0.2);
  if (u < 0) {   // riding in the jacket's side pocket, working its way out over the last few steps
    const k = clamp((u + 0.45) / 0.45), bob = Math.sin((t * 1.38) * Math.PI * 2 / 1.1) * 0.012;
    return { p: V(BX(t) - BX(DROP_T) + p0.x - 0.02 * k, 0.99 + bob * (1 - k) + 0.015 * k, BZ - 0.1 - 0.1 * k * k), r: [0.05 * k, 0, 1.35 - 0.6 * k * k] };
  }
  const g = 9.8, vy = 0.2, tland = (vy + Math.sqrt(vy * vy + 2 * g * (0.98 - SIDE - 0.012))) / g;
  if (u < tland) { const f = u / tland; return { p: V(p0.x - 0.25 * u, 0.98 + vy * u - 0.5 * g * u * u, p0.z - 0.1 * u), r: [lerp(0.05, Math.PI, f) + 0.6 * Math.sin(f * Math.PI), tland * 3 * f, lerp(0.75, 0.15, f) + 0.5 * Math.sin(f * Math.PI)] }; }
  const b = u - tland; const bounce = Math.max(0, Math.sin(Math.min(b, 0.22) / 0.22 * Math.PI)) * 0.035 * Math.exp(-b * 3);
  return { p: V(p0.x - 0.25 * tland - 0.05 * Math.min(b, 0.3), SIDE + 0.012 + bounce, p0.z - 0.1 * tland), r: [Math.PI, tland * 3, 0.15 + Math.min(b, .3)] };
}

// ----- alto walking (scene 1) -----
function altoWalk(t, lt, opt = {}) {
  const a = C.alto; show(a);
  const x = opt.x ?? AX(t);
  put(a, x, SIDE, AZ, Math.PI / 2);
  const gw = opt.gw || 0;
  act(a, t, walkLayers('m_walk_neutral_01', x, opt.g, gw, opt.gt ?? lt), opt.face || {}, { breath: 0.6, ...(opt.add || {}) });
}
function bossWalk(t, opt = {}) {
  const b = C.boss; show(b);
  const x = opt.x ?? BX(t);
  put(b, x, SIDE, opt.z ?? BZ, opt.yaw ?? Math.PI / 2);
  act(b, t, walkLayers('m_walk_neutral_02', x * 1.0), opt.face || {}, { breath: 0.5 });
}

// =============================== SHOTS ===============================
const SHOTS = [];
function shot(t0, t1, name, def) { SHOTS.push({ t0, t1, name, ...def }); }

// ---------- SCENE 1: HOOK ----------
shot(0, 2.8, 'S1a aerial', {
  cam(lt, u) {
    const p = vl(V(-60, 110, 60), V(3, 11, 14.2), ss(u)); const l = vl(V(110, 30, -20), V(AX(lt) + 6, 1, 11), ss(u));
    camSet(p, l, lerp(55, 42, u), lerp(-0.08, 0.02, ss(u)));
  },
  act(t, lt, u) {
    streetWorld(t, V(AX(t) + 10, 0, 0), { shadow: 70, focus: V(AX(t) + 20, 0, 0) });
    altoWalk(t, lt, { add: {} }); phonesOn('head'); bossWalk(t);
    C.storyState.hook = { t0: 0.15, t1: 2.95 };
    postP({ tilt: 0.55 * (1 - u), tiltCenter: 0.55, bloom: 0.7 });
  },
});
shot(2.8, 4.6, 'S1b walk+phone', {
  cam(lt, u) {
    const ax = AX(2.8 + lt);
    const ang = lerp(1.25, 0.85, ss(u));
    camSet(V(ax + Math.sin(ang) * 2.6, 1.55, AZ + Math.cos(ang) * 2.6), V(ax + 0.1, 1.42, AZ), lerp(34, 30, u));
  },
  act(t, lt, u) {
    streetWorld(t, V(AX(t), 0, 0), { avoid: [[AX(t), AZ, 2.2]] });
    const gw = sm((lt - 0.15) / 0.5);
    altoWalk(t, lt, { g: 'm_cell_phone_textmessage', gw, gt: 1.2 + lt, face: { lookY: -0.5 * gw }, add: { headPitch: 0.35 * gw } });
    phonesOn('head'); C.wallet.visible = false;
    if (gw > 0.3) inHand(C.phone, C.alto, 'R', [9, 2, 2], [Math.PI / 2, 0, 0]);
    bossWalk(t);
    C.storyState.phoneUI = { t0: 3.35, t1: 4.6, app: 'CALENDAR', time: '9:47 AM', title: 'JOB INTERVIEW — 10:00 AM', sub: 'Novara Group · 42nd floor', icon: '#ff3b30', glyph: '31', ka: 'სამუშაო გასაუბრება — 10:00' };
    postP({}); dofTo(V(AX(t), 1.45, AZ), 0.9);
  },
});
shot(4.6, 7.7, 'S1c look up', {
  cam(lt, u) {
    const ax = AX(4.6 + lt);
    const ang = lerp(0.55, -0.35, ss(u));
    camSet(V(ax + 2.0 + Math.sin(ang) * 1.2, lerp(0.55, 0.75, u), AZ + Math.cos(ang) * 1.9), V(ax + 0.2, 1.75, AZ - 0.3), lerp(38, 33, u), 0.05);
  },
  act(t, lt, u) {
    streetWorld(t, V(AX(t), 0, 0), { avoid: [[AX(t), AZ, 2.2]] });
    const look = sm((lt - 0.0) / 0.4) * (1 - sm((lt - 2.0) / 0.4));
    const down = sm((lt - 2.0) / 0.3) * (1 - sm((lt - 2.8) / 0.3));
    altoWalk(t, lt, { face: { lookY: 0.4 * look - 0.5 * down, brows: 0.3 * look }, add: { headPitch: -0.45 * look + 0.45 * down, headYaw: -0.35 * look } });
    phonesOn('neck'); C.phone.visible = false; bossWalk(t);
    postP({ bloom: 0.75 }); dofTo(V(AX(t), 1.5, AZ), 0.6);
  },
});
// ----- WALLET DROP: aerial -> slow-motion orbit around the falling wallet -> landing (story 7.7-9.0 is stretched in render time) -----
const rdt = (t0, lt) => toRender(t0 + lt) - toRender(t0);          // render seconds since the shot started
function showWallet(t) { const w = walletFall(t); C.wallet.visible = true; C.wallet.position.copy(w.p); C.wallet.rotation.set(...w.r); return w; }
shot(7.7, 8.0, 'S1d1 drop aerial', {
  warp: lt => { const r = rdt(7.7, lt); return (r < 0.9 ? 6.8 + r : 7.7 + (r - 0.9) * 0.3) - 7.7; },   // ~real time, easing into slow motion
  cam(lt, u, wl) {
    const t = 7.7 + wl, k = ss(u), bx = BX(t);
    // drone swoop: high over the parking lane (street, parked cars, Alto behind the boss) down to the boss's pocket
    const p = vl(V(bx - 10, 9.5, 3.0), V(bx - 1.9, 1.75, 9.3), k), l = vl(V(bx - 3.5, 0.6, 11.4), V(bx + 0.25, 0.95, 11.05), k);
    camSet(p, l, lerp(46, 34, k), lerp(-0.12, 0.02, k));
  },
  act(t0, lt, u, wl) {
    const t = 7.7 + wl;
    streetWorld(t, V(BX(t), 0, 0), { avoid: [[BX(t), BZ, 2], [AX(t), AZ, 2]], shadow: 30 });
    bossWalk(t); altoWalk(t, lt, { face: { lookY: 0.2 } }); phonesOn('neck'); C.phone.visible = false;
    showWallet(t);
    postP({ sat: 1.12, tilt: 0.4 * (1 - u), tiltCenter: 0.55, mblur: 0.6 }); dofTo(V(BX(t), 1, BZ), 0.4 * u); C.sfxMark = 'wallet';
  },
});
shot(8.0, 8.6, 'S1d2 slowmo orbit', {
  warp: lt => 7.86 + rdt(8.0, lt) * 0.125 - 8.0,        // 1/8 speed: the whole fall happens inside the orbit
  cam(lt, u, wl) {
    const t = 8.0 + wl, w = walletFall(t).p, a = lerp(-2.55, 0.35, ss(u)), r = lerp(1.15, 0.85, u);
    camSet(V(w.x + Math.sin(a) * r, w.y + 0.12 - 0.05 * u, w.z + Math.cos(a) * r), V(w.x, w.y - 0.02, w.z), 34, 0.03 * Math.sin(u * 3));
  },
  act(t0, lt, u, wl) {
    const t = 8.0 + wl;
    streetWorld(t, V(BX(t), 0, 0), { avoid: [[BX(t), BZ, 2.2], [WALLET_X, BZ, 1.6]] });
    bossWalk(t); C.alto.root.visible = false; C.phones.visible = false;
    const w = showWallet(t);
    postP({ sat: 1.05, vignette: 0.42, contrast: 1.12, mblur: 0.35 }); dofTo(w.p, 1.6);
  },
});
shot(8.6, 9.0, 'S1d3 wallet lands', {
  warp: lt => { const r = rdt(8.6, lt); return (r < 0.5 ? 8.16 + 0.3 * r : 8.31 + (r - 0.5)) - 8.6; },   // slow landing, ramps back to real time
  cam(lt, u, wl) {
    // low ground camera behind the wallet, boss walking away (unaware) in frame
    const p = vl(V(WALLET_X - 1.9, 0.26, BZ + 0.55), V(WALLET_X - 1.35, 0.2, BZ + 0.35), ss(u));
    const l = vl(V(WALLET_X + 1.4, 0.72, BZ - 0.05), V(WALLET_X + 0.6, 0.42, BZ - 0.1), ss(clamp(u * 1.3)));
    camSet(p, l, lerp(44, 38, ss(u)), -0.04);
  },
  act(t0, lt, u, wl) {
    const t = 8.6 + wl;
    streetWorld(t, V(BX(t), 0, 0), { avoid: [[BX(t), BZ, 2], [WALLET_X, BZ, 1.6]] });
    bossWalk(t);
    const w = showWallet(t);
    C.alto.root.visible = false; C.phones.visible = false;
    postP({ sat: 1.12 }); dofTo(w.p, 1.1);
  },
});
shot(9.0, 9.6, 'S1e notice', {
  cam(lt, u) { camSet(V(AX(9) + 0.75 + u * 0.1, 1.64, AZ + 0.05), V(AX(9) - 1, 1.62, AZ - 0.02), lerp(24, 19, ss(u))); },
  act(t, lt, u) {
    streetWorld(t, V(AX(9), 0, 0), { avoid: [[AX(9), AZ, 1.6]] });
    const a = C.alto; show(a); put(a, AX(9), SIDE, AZ, Math.PI / 2);
    act(a, t, idleLayers(a, t, 'm_idle_breathe_02'), { wide: 0.6, brows: 0.5, lookY: -0.45 }, { headPitch: 0.28 });
    phonesOn('neck');
    postP({ vignette: 0.4 }); dofTo(V(AX(9), 1.65, AZ), 1.3);
  },
});

// ---------- SCENE 2: THE DECISION + CHASE ----------
shot(9.6, 10.8, 'S2a pick up', {
  cam(lt, u) { const [p, l] = orbit(V(WALLET_X - 0.2, SIDE, AZ - 0.3), lerp(3.3, 2.9, u), lerp(0.55, 0.8, u), lerp(2.35, 1.95, ss(u)), lerp(0.55, 0.85, u)); camSet(p, l, 40, 0.03); },
  act(t, lt, u) {
    streetWorld(t, V(WALLET_X, 0, 0), { avoid: [[WALLET_X, AZ, 2.6]] });
    const a = C.alto; show(a);
    const k = sm((lt - 0.55) / 0.15);
    const layers = [L1('m_crouch_in', 1.45 + lt * 2.2, Math.max(0.001, 1 - k), { clamp: true }), L1('m_crouch_out', 0.75 + Math.max(0, lt - 0.55) * 2.4, Math.max(0.001, k), { clamp: true })];
    // place Alto so his right hand reaches the wallet at the bottom of the crouch
    const wp = walletFall(20).p;
    if (!C._crouchOff) { put(a, 0, 0, 0, Math.PI / 2); a.pose([L1('m_crouch_in', 2.8, 1, { clamp: true })]); a.root.updateMatrixWorld(true); const h = a.bones['Bip01_R_Hand'].getWorldPosition(new THREE.Vector3()); C._crouchOff = [h.x, h.z]; }
    put(a, wp.x - C._crouchOff[0] + 0.02, SIDE, wp.z - C._crouchOff[1], Math.PI / 2);
    act(a, t, layers, { lookY: -0.45 }, { headPitch: 0.35, breath: 0.7 });
    const reach = sm((lt - 0.2) / 0.25) * (1 - sm((lt - 0.62) / 0.3));
    reachIK(a, 'Bip01_R_Hand', ['Bip01_R_Forearm', 'Bip01_R_UpperArm', 'Bip01_Spine2'], wp.clone().add(V(0, 0.05, 0)), reach);
    phonesOn('neck');
    if (lt < 0.56) { const w = walletFall(20); C.wallet.visible = true; C.wallet.position.copy(w.p); C.wallet.rotation.set(...w.r); }
    else inHand(C.wallet, a, 'R', [9, 2, 3], [0, 0, 0]);
    postP({}); dofTo(V(wp.x, 0.7, wp.z), 0.6);
  },
});
shot(10.8, 12.1, 'S2b call out', {
  cam(lt, u) { const ax = WALLET_X - 0.45; camSet(V(ax - 2.4 + u * 0.3, 1.95, AZ + 1.6 + u * 0.2), V(ax + 6, 1.15, AZ - 0.6), lerp(36, 32, u), 0.02); },
  act(t, lt, u) {
    streetWorld(t, V(WALLET_X + 10, 0, 0), { avoid: [[WALLET_X, AZ, 2]] });
    const a = C.alto; show(a); put(a, WALLET_X - 0.45, SIDE, AZ - 0.1, Math.PI / 2 - 0.1);
    act(a, t, idleLayers(a, t, 'm_idle_breathe_02', 'm_wave_01', 0.85 * sm(lt / 0.3), 0.5 + lt), { brows: 0.6, browsOut: 0.4 }, { headYaw: 0.05 });
    phonesOn('neck'); inHand(C.wallet, a, 'L', [9, 2, -3]);
    bossWalk(t, { x: BX(t) + 6 });
    postP({}); dofTo(V(BX(t) + 6, 1.4, BZ), 0.5);
  },
});
shot(12.1, 13.1, 'S2c phone check', {
  cam(lt, u) { const ax = WALLET_X - 0.45; camSet(V(ax + 0.55, 1.52, AZ + 0.55), V(ax + 0.25, 1.15, AZ - 0.05), lerp(30, 24, ss(u))); },
  act(t, lt, u) {
    streetWorld(t, V(WALLET_X + 10, 0, 0), { avoid: [[WALLET_X, AZ, 2]] });
    const a = C.alto; show(a); put(a, WALLET_X - 0.45, SIDE, AZ - 0.1, Math.PI / 2);
    act(a, t, idleLayers(a, t, 'm_idle_breathe_02', 'm_cell_phone_textmessage', 1, 1.5 + lt), { lookY: -0.5 }, { headPitch: 0.35 });
    phonesOn('neck'); inHand(C.phone, a, 'R', [9, 2, 2], [Math.PI / 2, 0, 0]); inHand(C.wallet, a, 'L', [9, 2, -3]);
    C.storyState.phoneUI = { t0: 12.15, t1: 13.1, app: 'REMINDER', time: '9:56 AM', title: 'Interview in 4 min!', sub: 'Novara Group HQ', icon: '#ff9500', glyph: '⏰', clock: '9:56', urgent: true, y: 260, ka: 'გასაუბრებამდე 4 წუთია!' };
    postP({}); dofTo(V(WALLET_X, 1.2, AZ), 1.0);
  },
});
shot(13.1, 14.1, 'S2d come on man', {
  cam(lt, u) { const ax = WALLET_X - 0.45; camSet(V(ax + 1.0 - u * 0.15, 1.66, AZ - 0.25), V(ax, 1.62, AZ - 0.05), lerp(24, 21, u), -0.03); },
  act(t, lt, u) {
    streetWorld(t, V(WALLET_X + 10, 0, 0), { avoid: [[WALLET_X, AZ, 2]] });
    const a = C.alto; show(a); put(a, WALLET_X - 0.45, SIDE, AZ - 0.1, Math.PI / 2 + 0.2);
    const k = sm((lt - 0.75) / 0.25);
    act(a, t, [...idleLayers(a, t, 'm_idle_scratch_head_01').map(l => ({ ...l, weight: 1 - k })), L1('m_run_fast_01', lt * 0.8, Math.max(0.001, k))], { frown: 0.35, squint: 0.4, brows: 0.3 }, { headYaw: 0.25, headRoll: -0.1 });
    phonesOn('neck'); inHand(C.wallet, a, 'L', [9, 2, -3]);
    postP({}); dofTo(V(WALLET_X, 1.6, AZ), 1.2);
  },
});
// ----- CHASE -----
const RX = t => 44 + (t - 14.1) * 5.0;  // alto running x during chase (cheated per shot)
shot(14.1, 15.3, 'C1 aerial crossing', {
  cam(lt, u) {
    const c = V(C.CROSS_X - 1, 0, 11), a = lerp(-0.35, 0.25, u), h = lerp(36, 30, u);
    C.camera.position.set(c.x + Math.sin(a) * 2, h, c.z + Math.cos(a) * 2);
    C.camera.up.set(Math.sin(a + Math.PI * 0.5), 0, Math.cos(a + Math.PI * 0.5)); C.camera.lookAt(c); C.camera.fov = 42; C.camera.near = 0.5; C.camera.updateProjectionMatrix();
  },
  act(t, lt, u) {
    streetWorld(t, V(C.CROSS_X, 0, 0), { shadow: 32, pedSpan: 30 });
    const b = C.boss; show(b); const bx = C.CROSS_X - 4 + lt * 1.4; put(b, bx, 0.02, 11.4, Math.PI / 2); act(b, t, walkLayers('m_walk_neutral_02', bx), {});
    const a = C.alto; show(a); const ax = C.CROSS_X - 16 + lt * 5.2; put(a, ax, SIDE, AZ + 0.4, Math.PI / 2);
    act(a, t, [L1('m_run_fast_01', ax / RUNV, 1)], { brows: 0.4 }, {}); phonesOn('neck'); inHand(C.wallet, a, 'R', [9, 2, 3]);
    postP({ tilt: 0.75, tiltCenter: 0.5, bloom: 0.6 });
  },
});
shot(15.3, 16.4, 'C2 cyclist', {
  cam(lt, u) {
    const ax = C.CROSS_X - 6 + lt * 4.6;
    const p = V(ax + 4.6 - lt * 0.8, 0.85, AZ + 0.9), l = V(ax + 0.4, 1.05, AZ - 0.1);
    if (u > 0.82) { const w = (u - 0.82) / 0.18; l.x += ss(w) * 6; l.z -= ss(w) * 4; }   // whip pan out
    camSet(p, l, 42, 0.06 * Math.sin(lt * 3));
  },
  act(t, lt, u) {
    streetWorld(t, V(C.CROSS_X, 0, 0), { avoid: [[C.CROSS_X - 6 + lt * 4.6, AZ, 1.2]] });
    const a = C.alto; show(a);
    const ax = C.CROSS_X - 6 + lt * 4.6;
    const dodge = sm((lt - 0.25) / 0.2) * (1 - sm((lt - 0.65) / 0.25));
    put(a, ax, ax > C.CROSS_X - C.CROSS_HALF ? 0.02 : SIDE, AZ + dodge * 0.55, Math.PI / 2 - dodge * 0.5);
    act(a, t, [L1('m_run_fast_01', ax / RUNV, 1)], { wide: 0.7 * dodge, brows: 0.6 * dodge }, { bones: { Bip01_Spine1: [0, -0.35 * dodge, 0] } });
    phonesOn('neck'); inHand(C.wallet, a, 'R', [9, 2, 3]);
    // cyclist: crossing in front of Alto (riding -Z), rider = pedestrian model 0 in a riding pose
    const bk = C.bike; bk.visible = true; const bz = 16 - lt * 6.5; bk.position.set(C.CROSS_X - 4.0 + 0.35 * lt, 0.02, bz); bk.rotation.y = Math.PI;
    const r = C.peds[2]; r.root.visible = true; put(r, bk.position.x, 0.42, bz + 0.15, Math.PI);
    act(r, t, [L1('m_sit_chair_breathe_01', 1, 1)], {}, { breath: 0, bones: { Bip01_L_UpperArm: [0, 0.2, -0.9], Bip01_R_UpperArm: [0, 0.2, -0.9], Bip01_L_Thigh: [0, 0, 0.35 * Math.sin(lt * 10)], Bip01_R_Thigh: [0, 0, -0.35 * Math.sin(lt * 10)], Bip01_Spine: [0, 0, 0.3] } });
    postP({}); dofTo(V(ax, 1.2, AZ), 0.5);
  },
});
shot(16.4, 17.6, 'C3 car brakes', {
  cam(lt, u) {
    const z = brakerZ(lt);
    camSet(V(C.CROSS_X + 1.9, 1.15 - u * 0.25, 8.4), V(C.CROSS_X + 3.5, 0.8, 16), 42, -0.05 + 0.08 * Math.sin(lt * 30) * Math.exp(-Math.max(0, lt - 0.55) * 6) * (lt > 0.5 ? 1 : 0));
  },
  act(t, lt, u) {
    streetWorld(t, V(C.CROSS_X, 0, 0), { noQueue: false, avoid: [[C.CROSS_X + 2, 11.5, 2.5]] });
    for (const q of C.crossQueue) if (q.position.z > 0 && q.userData.queue < 2) q.visible = false;
    const car = C.braker; car.visible = true; const z = brakerZ(lt);
    car.position.set(C.CROSS_X + 3.4, 0, z); car.rotation.y = Math.PI;
    const decel = lt > 0.35 && lt < 0.95 ? 1 : 0;
    car.userData.body.rotation.x = -0.035 * sm((lt - 0.35) / 0.15) * (1 - sm((lt - 0.95) / 0.3)) ; // nose dive (car faces -Z)
    C.setBrake(car, sm((lt - 0.3) / 0.08)); C.spinWheels(car, -z);
    const a = C.alto; show(a); const ax = C.CROSS_X - 1.5 + lt * 5.2; put(a, ax, 0.02, 11.6, Math.PI / 2);
    act(a, t, [L1('m_run_fast_01', ax / RUNV, 1)], { wide: 0.5 }, {}); phonesOn('neck'); inHand(C.wallet, a, 'R', [9, 2, 3]);
    postP({ bloom: 0.8 }); dofTo(V(C.CROSS_X + 3.4, 0.8, z - 2), 0.3);
    C.sfxMark = 'brake';
  },
});
function brakerZ(lt) { const z0 = 23, v = 11, tb = 0.35; if (lt < tb) return z0 - v * lt; const d = Math.min(lt - tb, 0.6); return z0 - v * tb - (v * d - 0.5 * (v / 0.6) * d * d); }
shot(17.6, 18.5, 'C4 headphones fall', {
  warp: lt => lt < 0.2 ? lt : 0.2 + (lt - 0.2) * 0.45,
  cam(lt, u, wl) { const ax = 68 + wl * 5.2; const tf = Math.max(0, wl - 0.18); const px = 68 + 0.18 * 5.2 + 0.05 + 1.2 * tf; const mx = (ax + px) / 2; camSet(V(mx + 0.6, 1.15, AZ + 3.4), V(mx, 1.0, AZ), 44, 0.04); },
  act(t0, lt, u, wl) {
    const t = 17.6 + wl;
    streetWorld(t, V(70, 0, 0), { avoid: [[68 + wl * 5.2, AZ, 1.8]] });
    const a = C.alto; show(a); const ax = 68 + wl * 5.2; put(a, ax, SIDE, AZ, Math.PI / 2);
    act(a, t, [L1('m_run_fast_01', ax / RUNV, 1)], {}, {}); inHand(C.wallet, a, 'R', [9, 2, 3]);
    const tf = wl - 0.18;
    if (tf < 0) phonesOn('neck');
    else { const n0 = V(68 + 0.18 * 5.2 + 0.05, 1.45, AZ); const p = V(n0.x + 1.2 * tf, Math.max(SIDE + 0.05, n0.y + 0.6 * tf - 4.9 * tf * tf), n0.z + 0.3 * tf); phonesOn('world', a, { pos: p, rx: tf * 7, ry: tf * 4, rz: tf * 5 }); }
    postP({}); dofTo(V(ax, 1.3, AZ), 0.6);
  },
});
const PUD = { x: 59 + 7 + 9, z: 11.2 };
shot(18.5, 19.5, 'C5 puddle jump', {
  warp: lt => lt < 0.25 ? lt : (lt < 0.75 ? 0.25 + (lt - 0.25) * 0.35 : 0.425 + (lt - 0.75)),
  cam(lt, u, wl) { const ax = PUD.x - 2.2 + wl * 5.2; camSet(V(lerp(PUD.x - 0.6, PUD.x + 0.8, ss(u)), 0.32, PUD.z + 3.6), V(ax + 0.25, 0.8, PUD.z + 0.2), lerp(46, 40, u), 0.05); },
  act(t0, lt, u, wl) {
    const t = 18.5 + wl;
    streetWorld(t, V(PUD.x, 0, 0), { avoid: [[PUD.x, PUD.z, 2.5]] });
    const a = C.alto; show(a); const ax = PUD.x - 2.2 + wl * 5.2;
    const jt = (ax - (PUD.x - 1.3)) / 2.6; const jump = jt > 0 && jt < 1 ? Math.sin(jt * Math.PI) * 0.5 : 0;
    put(a, ax, SIDE + jump, PUD.z + 0.2, Math.PI / 2);
    act(a, t, [L1('m_run_fast_01', jt > 0 && jt < 1 ? (PUD.x - 1.3) / RUNV + jt * 0.08 : ax / RUNV, 1)], { wide: 0.3 }, { bones: { Bip01_L_Thigh: [0, 0, jump * 1.0], Bip01_R_Thigh: [0, 0, -jump * 0.6], Bip01_L_Calf: [0, 0, -jump * 1.2] } });
    phonesOn('off'); C.phones.visible = false; inHand(C.wallet, a, 'R', [9, 2, 3]);
    postP({ bloom: 0.7 }); dofTo(V(ax, 0.8, PUD.z), 0.45);
  },
});
shot(19.5, 20.2, 'C6 slip', {
  cam(lt, u) { const ax = PUD.x + 2 + lt * 4.0; camSet(V(ax + 3.0, 1.2, AZ - 0.6), V(ax, 1.0, AZ), 34, -0.06); },
  act(t, lt, u) {
    streetWorld(t, V(PUD.x, 0, 0), { avoid: [[PUD.x + 2 + lt * 4, AZ, 2]] });
    const a = C.alto; show(a); const ax = PUD.x + 2 + lt * 4.0;
    const slip = Math.sin(clamp((lt - 0.05) / 0.45) * Math.PI);
    put(a, ax, SIDE, AZ, Math.PI / 2); a.root.rotation.z = -0.0; a.root.rotation.x = 0;
    act(a, t, [L1('m_run_fast_01', ax / RUNV, 1)], { wide: 0.8 * slip, brows: 0.7 * slip, jaw: 0.2 * slip }, { bones: { Bip01_Spine: [0, 0.18 * slip, -0.25 * slip], Bip01_L_UpperArm: [0, 0.9 * slip, 0], Bip01_R_UpperArm: [0, 0.6 * slip, 0], Bip01_L_Thigh: [0, 0, 0.5 * slip] } });
    a.root.rotation.z = 0.12 * slip;
    C.phones.visible = false; inHand(C.wallet, a, 'R', [9, 2, 3]);
    postP({}); dofTo(V(ax, 1.2, AZ), 0.5);
  },
});
shot(20.2, 20.6, 'C7 wallet in hand', {
  cam(lt, u) { const ax = 92 + lt * 5.2; camSet(V(ax + 1.5, 0.95, AZ + 1.7), V(ax + 0.25, 0.95, AZ), 34 + u * 8, 0.1 * u); },
  act(t, lt, u) {
    streetWorld(t, V(92, 0, 0), { avoid: [[92 + lt * 5.2, AZ, 2]] });
    const a = C.alto; show(a); const ax = 92 + lt * 5.2; put(a, ax, SIDE, AZ, Math.PI / 2);
    act(a, t, [L1('m_run_fast_01', ax / RUNV, 1)], {}, {}); C.phones.visible = false; inHand(C.wallet, a, 'R', [9, 2, 3]);
    postP({}); dofTo(V(ax, 0.95, AZ + 0.2), 0.9);
  },
});

// ---------- SCENE 3: THE GOOD DEED (plaza) ----------
function plazaActors(t, opt = {}) {
  streetWorld(t, V(PLAZA_X(), 0, 0), { avoid: [[PLZ.ax, PLZ.az, 2.5], [PLZ.bx, PLZ.bz, 2.5]], focus: V(PLZ.bx, 0, PLZ.bz) });
  const a = C.alto, b = C.boss; show(a, b);
  // boss
  const bTurn = opt.bossTurn ?? 1;
  const byaw = lerp(0.15, yawTo(PLZ.bx, PLZ.bz, PLZ.ax, PLZ.az), bTurn);
  put(b, PLZ.bx, SIDE, PLZ.bz, byaw);
  const bl = opt.bossLayers ? opt.bossLayers(t) : talkBody(b, t, 'boss', 'm_idle_breathe_01', opt.bossTalk || 'm_gestic_talk_neutral_02', 'm_gestic_listen_neutral_01');
  const ht = headTo(b, PLZ.ax, SIDE + 1.6, PLZ.az, 0.8);
  act(b, t, bl, { smile: opt.bossSmile || 0, brows: opt.bossBrows || 0, wide: opt.bossWide || 0 }, { ...ht, breath: 0.6 });
  // alto
  const ayaw = opt.altoYaw ?? yawTo(PLZ.ax, PLZ.az, PLZ.bx, PLZ.bz);
  put(a, opt.altoX ?? PLZ.ax, SIDE, opt.altoZ ?? PLZ.az, ayaw);
  const al = opt.altoLayers ? opt.altoLayers(t) : talkBody(a, t, 'alto', 'm_idle_breathe_03', opt.altoTalk || 'm_gestic_talk_relaxed_01', 'm_gestic_listen_relaxed_01', { gmax: 0.9 });
  const ha = headTo(a, PLZ.bx, SIDE + 1.65, PLZ.bz, 0.8);
  act(a, t, al, { smile: opt.altoSmile || 0, brows: opt.altoBrows || 0, wide: opt.altoWide || 0 }, { ...ha, breath: opt.puff ?? 1.0, breathPeriod: opt.puffP || 3.2 });
  C.phones.visible = false;
}
const PLAZA_X = () => C.PLAZA_X;
const MIDP = () => V((PLZ.ax + PLZ.bx) / 2, SIDE, (PLZ.az + PLZ.bz) / 2);
shot(20.6, 23.0, 'S3a arrive', {
  cam(lt, u) {
    const m = MIDP(); const arrive = clamp(lt / 1.1); const ax = lerp(PLZ.ax - 7, PLZ.ax, ss(arrive)), az = lerp(PLZ.az - 1.5, PLZ.az, arrive);
    const p = vl(V(m.x + 2.5, 1.0, m.z - 3.2), V(m.x + 1.2, 1.5, m.z - 5.6), ss(u));
    const l = vl(V(ax + 0.4, 1.1, az), m.clone().add(V(0, 1.45, 0)), ss(clamp((lt - 0.5) / 1.4)));
    camSet(p, l, lerp(40, 36, u), -0.03);
  },
  act(t, lt, u) {
    const arrive = clamp(lt / 1.1);
    plazaActors(t, {
      bossTurn: sm((lt - 1.7) / 0.6), altoX: lerp(PLZ.ax - 7, PLZ.ax, ss(arrive)), altoZ: lerp(PLZ.az - 1.5, PLZ.az, arrive),
      altoLayers: tt => lt < 1.1 ? [L1('m_run_neutral_01', (PLZ.ax - 7 + 7 * ss(arrive)) / 3.8, 1 - sm((lt - 0.7) / 0.4)), L1('m_idle_breathe_03', tt, Math.max(0.001, sm((lt - 0.7) / 0.4)))] : idleLayers(C.alto, tt, 'm_idle_breathe_03', 'm_gestic_presentation_right_01', sm((lt - 1.2) / 0.4) * 0.9, 0.6 + lt * 0.6),
      bossLayers: tt => lt < 1.7 ? walkLayers('m_walk_neutral_02', 0.5 + lt * 1.38) : idleLayers(C.boss, tt, 'm_idle_breathe_01'),
      puff: 3.5, puffP: 0.9,
    });
    if (lt < 1.7) { C.boss.root.position.z = PLZ.bz + (lt - 1.7) * -1.2; }
    inHand(C.wallet, C.alto, 'R', [9, 2, 3]);
    postP({ bloom: 0.7 });
  },
});
shot(23.0, 25.75, 'S3b my goodness', {
  cam(lt, u) { const a = V(PLZ.ax, SIDE + 1.55, PLZ.az); const b = V(PLZ.bx, SIDE + 1.6, PLZ.bz); const p = a.clone().add(V(-0.55, 0.05, -0.35)).lerp(b, -0.25); camSet(vl(p, p.clone().lerp(b, 0.25), ss(u)), b, lerp(30, 26, u), 0.02); },
  act(t, lt, u) { plazaActors(t, { bossTurn: 1, bossWide: 0.5 * (1 - sm((lt - 1) / 1)), bossBrows: 0.7, bossTalk: 'm_gestic_talk_excited_01', puff: 2.5, puffP: 1.1 }); inHand(C.wallet, C.boss, 'R', [9, 2, 3]); postP({}); dofTo(V(PLZ.bx, SIDE + 1.6, PLZ.bz), 1.0); },
});
shot(25.75, 29.15, 'S3c checks wallet', {
  cam(lt, u) { const b = V(PLZ.bx, SIDE, PLZ.bz); const [p, l] = orbit(b, lerp(1.95, 1.55, u), 1.62, yawTo(PLZ.bx, PLZ.bz, PLZ.ax, PLZ.az) + lerp(0.7, 0.3, ss(u)), 1.42); camSet(p, l, 34, -0.02); },
  act(t, lt, u) { plazaActors(t, { bossLayers: tt => idleLayers(C.boss, tt, 'm_idle_breathe_01', 'm_cell_phone_textmessage', 0.9, 1 + lt * 0.5), bossSmile: 0.3 * sm((lt - 1.5) / 0.5), puff: 1.8, puffP: 1.6 }); inHand(C.wallet, C.boss, 'R', [9, 2, 3], [0, 0, 1.2]); C.wallet.scale.set(1, 1, 1); postP({}); dofTo(V(PLZ.bx, SIDE + 1.3, PLZ.bz), 1.1); },
});
shot(29.15, 30.9, 'S3d all good', {
  cam(lt, u) { const a = V(PLZ.ax, SIDE + 1.55, PLZ.az), b = V(PLZ.bx, SIDE + 1.6, PLZ.bz); const p = b.clone().add(V(0.5, 0.05, 0.25)).lerp(a, -0.2); camSet(vl(p, p.clone().lerp(a, 0.2), ss(u)), a, lerp(30, 27, u), -0.02); },
  act(t, lt, u) { plazaActors(t, { altoSmile: 0.5, altoTalk: 'm_gestic_talk_cool', puff: 1.4 }); C.wallet.visible = false; postP({}); dofTo(V(PLZ.ax, SIDE + 1.6, PLZ.az), 1.0); },
});
shot(30.9, 33.05, 'S3e quite some trouble', {
  cam(lt, u) { const m = MIDP(); const [p, l] = orbit(m, lerp(5.8, 5.0, ss(u)), 1.6, lerp(2.3, 1.95, ss(u)) + yawTo(PLZ.ax, PLZ.az, PLZ.bx, PLZ.bz), 1.35); camSet(p, l, 38); },
  act(t, lt, u) { plazaActors(t, { bossSmile: 0.25, bossTalk: 'm_gestic_talk_self_assured_01', puff: 1.2 }); postP({}); dofTo(V(PLZ.bx, SIDE + 1.6, PLZ.bz), 0.6); },
});
shot(33.05, 36.05, 'S3f wouldnt want', {
  cam(lt, u) { const a = V(PLZ.ax, SIDE, PLZ.az); const [p, l] = orbit(a, lerp(1.9, 1.4, ss(u)), 1.55, yawTo(PLZ.ax, PLZ.az, PLZ.bx, PLZ.bz) + lerp(-0.5, -0.15, u), 1.55); camSet(p, l, 30, 0.02); },
  act(t, lt, u) { plazaActors(t, { altoSmile: 0.25, altoTalk: 'm_gestic_shrug_01', puff: 1.1 }); postP({}); dofTo(V(PLZ.ax, SIDE + 1.6, PLZ.az), 1.0); },
});
shot(36.05, 37.7, 'S3g decent of you', {
  cam(lt, u) { const b = V(PLZ.bx, SIDE + 1.6, PLZ.bz); camSet(vl(b.clone().add(V(-1.3, 0.0, -0.9)), b.clone().add(V(-0.95, 0.02, -0.65)), ss(u)), b, 26); },
  act(t, lt, u) { plazaActors(t, { bossSmile: 0.75, bossTalk: 'm_gestic_talk_relaxed_02', puff: 1 }); postP({ warm: 0.08 }); dofTo(V(PLZ.bx, SIDE + 1.6, PLZ.bz), 1.2); },
});
shot(37.7, 39.0, 'S3h have a good one', {
  cam(lt, u) { const m = MIDP(); const [p, l] = orbit(m, 3.4, 1.4, yawTo(PLZ.ax, PLZ.az, PLZ.bx, PLZ.bz) - Math.PI / 2 + lerp(-0.2, 0.25, u), 1.3); camSet(p, l, 36); },
  act(t, lt, u) {
    const turn = sm((lt - 0.8) / 0.5);
    plazaActors(t, { altoSmile: 0.6, bossSmile: 0.6, altoLayers: tt => idleLayers(C.alto, tt, 'm_idle_breathe_01', 'm_wave_01', 0.8 * (1 - turn), 0.3 + lt), altoYaw: lerp(yawTo(PLZ.ax, PLZ.az, PLZ.bx, PLZ.bz), -2.2, turn) });
    postP({});
  },
});
shot(39.0, 39.95, 'S3i 10:04', {
  cam(lt, u) { const a = V(PLZ.ax - 1.5, SIDE, PLZ.az - 0.6); camSet(V(a.x - 0.55, 1.55 + SIDE, a.z - 0.55), V(a.x - 0.2, 1.2 + SIDE, a.z - 0.1), lerp(30, 22, ss(u))); },
  act(t, lt, u) {
    plazaActors(t, { altoX: PLZ.ax - 1.5, altoZ: PLZ.az - 0.6, altoYaw: -2.3, altoLayers: tt => idleLayers(C.alto, tt, 'm_idle_breathe_01', 'm_cell_phone_textmessage', 1, 1.6 + lt), altoWide: sm((lt - 0.45) / 0.15) * 0.9, altoBrows: sm((lt - 0.45) / 0.15) });
    inHand(C.phone, C.alto, 'R', [9, 2, 2], [Math.PI / 2, 0, 0]);
    C.storyState.phoneUI = { t0: 39.05, t1: 39.95, app: 'CLOCK', time: 'now', title: '10:04 AM', sub: 'You are late for: JOB INTERVIEW', icon: '#ff3b30', glyph: '!', clock: '10:04', urgent: true, y: 240, ka: 'გასაუბრებაზე აგვიანებ!' };
    postP({}); dofTo(V(PLZ.ax - 1.5, 1.3, PLZ.az - 0.6), 1.0);
  },
});
shot(39.95, 41.8, 'S3j im late', {
  cam(lt, u) {
    const a = V(PLZ.ax - 1.5, SIDE + 1.62, PLZ.az - 0.6);
    if (lt < 1.1) camSet(V(a.x - 0.9, a.y, a.z - 0.8), a, 24, 0.03);
    else { const w = ss((lt - 1.1) / 0.75); camSet(V(a.x - 0.9 - w * 1.5, a.y - w * 0.4, a.z - 0.8 - w * 0.5), vl(a, V(C.HQ.x, 120, C.HQ.z), w), 24 + w * 22, 0.03 + w * 0.25); }
  },
  act(t, lt, u) {
    const run = sm((lt - 1.0) / 0.2);
    plazaActors(t, { altoX: PLZ.ax - 1.5 + Math.max(0, lt - 1.05) * 4, altoZ: PLZ.az - 0.6 - Math.max(0, lt - 1.05) * 1.5, altoYaw: -2.3 + run * 0.6, altoLayers: tt => [...idleLayers(C.alto, tt, 'm_idle_breathe_02').map(l => ({ ...l, weight: 1 - run })), L1('m_run_fast_01', lt * 1.0, Math.max(0.001, run))], altoWide: 0.6, altoBrows: 0.8 });
    postP({ mblur: 1.5 });
  },
});

// ---------- SCENE 4: THE INTERVIEW ----------
shot(41.8, 44.0, 'S4a HQ rise', {
  cam(lt, u) {
    const hq = C.HQ; const fz = hq.z + hq.d / 2;
    const p = vl(V(hq.x - 26, 2.5, fz + 34), V(hq.x - 12, 95, fz + 22), ss(u)); const l = vl(V(hq.x, 14, fz), V(hq.x + 5, 150, fz - 5), ss(u));
    camSet(p, l, lerp(50, 42, u), lerp(0.05, -0.1, u));
  },
  act(t, lt, u) {
    streetWorld(t, V(C.HQ.x - 10, 0, 0), { shadow: 90, focus: V(C.HQ.x, 0, C.HQ.z + 20) });
    const a = C.alto; show(a); const ax = C.HQ.x - 14 + lt * 4.8; put(a, ax, SIDE, -12.0 + lt * 0.3, Math.PI / 2 + 0.6);
    act(a, t, [L1('m_run_fast_01', ax / RUNV, 1)], {}, {});
    postP({ bloom: 0.85 });
  },
});
const REC = () => V(C.HQ.x, 0.02, C.HQ.z + 4);   // reception group origin
function recActors(t, opt = {}) {
  interiorWorld(t, 'reception', { focus: REC(), shadow: 16 });
  const R = REC(), r = C.recep, a = C.alto; show(r, a);
  const rp = V(R.x - 0.2, 0.02, R.z - 2.05);
  put(r, rp.x, rp.y, rp.z, 0.08);
  const ap = V(R.x + (opt.ax ?? 0.3), 0.02, R.z + (opt.az ?? 0.0));
  put(a, ap.x, ap.y, ap.z, opt.ayaw ?? yawTo(ap.x, ap.z, rp.x, rp.z));
  const rl = opt.recLayers ? opt.recLayers(t) : talkBody(r, t, 'recep', 'f_idle_breathe_01', 'f_gestic_talk_neutral_01', 'f_idle_neutral_01');
  act(r, t, rl, { smile: opt.recSmile ?? 0.55 }, { ...headTo(r, ap.x, 1.6, ap.z), breath: 0.6 });
  const al = opt.altoLayers ? opt.altoLayers(t) : talkBody(a, t, 'alto', 'm_idle_breathe_03', 'm_gestic_talk_nervous_01' in C.clips ? 'm_gestic_talk_nervous_01' : 'm_gestic_talk_relaxed_01', 'm_gestic_listen_relaxed_01');
  act(a, t, al, { smile: opt.altoSmile ?? 0.2, brows: opt.altoBrows ?? 0.3 }, { ...headTo(a, rp.x, 1.65, rp.z), breath: opt.puff ?? 2.2, breathPeriod: opt.puffP ?? 1.2 });
  phonesOn('neck', a); C.phone.visible = false; C.wallet.visible = false;
  return { R, rp, ap };
}
shot(44.0, 46.35, 'S4b reception', {
  cam(lt, u) { const R = REC(); const p = vl(V(R.x + 4.5, 1.7, R.z + 5.5), V(R.x + 2.6, 1.6, R.z + 3.4), ss(u)); camSet(p, V(R.x - 0.1, 1.35, R.z - 2.2), 38, 0.02); },
  act(t, lt, u) { const enter = clamp(lt / 1.0); recActors(t, { az: lerp(4.5, 0.0, ss(enter)), altoLayers: tt => lt < 1.0 ? walkLayers('m_walk_fast_01', lt * 1.85) : talkBody(C.alto, tt, 'alto', 'm_idle_breathe_03', 'm_gestic_talk_relaxed_01', 'm_gestic_listen_relaxed_01') }); postP({ warm: 0.08, exposure: 0.76, contrast: 1.12 }); dofTo(V(REC().x, 1.5, REC().z - 4), 0.35); },
});
shot(46.35, 48.2, 'S4c thats me', {
  cam(lt, u) { const R = REC(); const a = V(R.x + 0.3, 1.6, R.z + 0.0); camSet(vl(V(R.x - 0.75, 1.78, R.z - 2.9), V(R.x - 0.6, 1.74, R.z - 2.5), ss(u)), a, 30, -0.02); },
  act(t, lt, u) { recActors(t, { altoSmile: 0.35, altoBrows: 0.5 }); postP({ warm: 0.08, exposure: 0.76, contrast: 1.12 }); dofTo(V(REC().x + 0.3, 1.6, REC().z), 0.9); },
});
shot(48.2, 50.5, 'S4d this way', {
  cam(lt, u) { const R = REC(); const [p, l] = orbit(V(R.x + 0.05, 0, R.z - 1.0), lerp(5.6, 5.0, u), 1.7, lerp(1.25, 1.0, ss(u)), 1.35); camSet(p, l, 36); },
  act(t, lt, u) { recActors(t, { recLayers: tt => idleLayers(C.recep, tt, 'f_idle_breathe_01', lt > 1.0 ? 'f_invite_sit' : 'f_gestic_talk_neutral_01', 0.85, lt > 1.0 ? (lt - 1.0) + 0.3 : tt), recSmile: 0.75 }); postP({ warm: 0.08, exposure: 0.76, contrast: 1.12 }); dofTo(V(REC().x, 1.5, REC().z - 1), 0.3); },
});
// ----- office -----
const OFF = () => V(C.HQ.x, C.OFFICE_Y, C.HQ.z + 6);
const OP = (x, z, y = 0) => OFF().add(V(x, y, z));   // office local -> world
function officeBase(t, opt = {}) {
  interiorWorld(t, 'office', { focus: OFF().add(V(2, 0, 0)), shadow: 12, sunI: 3.6 });
  C.hemi.intensity = 1.1; C.inter.offLight.intensity = 14; C.inOffice = true;
  C.inter.echair.rotation.y = opt.chairYaw ?? -Math.PI / 2 * 0;
}
// boss in executive chair: chair yaw 0 => facing -X? chair local back is at +X, so seated character faces -X when chair rot 0
function bossSeated(t, chairYaw, face = {}, layers = null) {
  const b = C.boss; show(b);
  const cp = OP(4.3, 0.6); const yaw = -Math.PI / 2 + chairYaw;
  put(b, cp.x + Math.sin(yaw) * -0.12, cp.y, cp.z + Math.cos(yaw) * -0.12, yaw);
  C.inter.echair.rotation.y = chairYaw;
  const ls = layers || talkBody(b, t, 'boss', 'm_sit_chair_breathe_01', 'm_sit_chair_gestic_thoughtful', 'm_sit_chair_idle_neutral_01', { gmax: 0.7 });
  return act(b, t, ls, face, { ...(face.head || {}), breath: 0.6 });
}
function altoStand(t, x, z, yaw, face = {}, layers = null, add = {}) {
  const a = C.alto; show(a); const p = OP(x, z); put(a, p.x, p.y, p.z, yaw);
  const ls = layers || talkBody(a, t, 'alto', 'm_idle_breathe_01', 'm_gestic_talk_relaxed_01', 'm_gestic_listen_neutral_01');
  act(a, t, ls, face, { breath: 1.0, ...add }); C.phones.visible = false; C.phone.visible = false; C.wallet.visible = false;
}
function altoSeated(t, face = {}, layers = null, add = {}) {
  const a = C.alto; show(a); const p = OP(1.6, 0.6); put(a, p.x - 0.12, p.y, p.z, Math.PI / 2);
  const ls = layers || talkBody(a, t, 'alto', 'm_sit_chair_idle_nervous_01', 'm_sit_chair_gestic_shrug_01', 'm_sit_chair_breathe_01', { gmax: 0.8 });
  act(a, t, ls, face, { breath: 1.0, ...add }); C.phones.visible = false; C.phone.visible = false; C.wallet.visible = false;
}
function bossStand(t, x, z, yaw, face = {}, talk = 'm_gestic_talk_neutral_01', add = {}) {
  const b = C.boss; show(b); const p = OP(x, z); put(b, p.x, p.y, p.z, yaw);
  C.inter.echair.rotation.y = -0.2;
  return act(b, t, talkBody(b, t, 'boss', 'm_idle_breathe_01', talk, 'm_gestic_listen_neutral_01', { gmax: 0.75, speed: 0.85 }), face, { breath: 0.6, ...add });
}
shot(50.5, 52.65, 'S4e office reveal (chair)', {
  cam(lt, u) { const p = vl(OP(-6.5, 4.6, 1.7), OP(-4.6, 3.2, 1.6), ss(u)); camSet(p, OP(4.4, 0.6, 1.2), lerp(40, 34, u), 0.02); },
  act(t, lt, u) {
    officeBase(t);
    bossSeated(t, Math.PI * 0.95 - sm((lt - 0.6) / 1.3) * Math.PI * 0.75, {});
    const enter = clamp(lt / 1.4);
    altoStand(t, lerp(-7, -3.6, ss(enter)), lerp(3.5, 2.2, ss(enter)), Math.PI / 2 - 0.4, { brows: 0.3 }, enter < 1 ? walkLayers('m_walk_neutral_01', lt * 1.4) : null);
    postP({ warm: 0.06, bloom: 0.75 }); dofTo(OP(4.3, 0.6, 1.2), 0.25);
  },
});
shot(52.65, 53.65, 'S4f freeze', {
  cam(lt, u) { const y = Math.PI / 2 - 0.4; const f = V(Math.sin(y), 0, Math.cos(y)); const a = boneWorld(C.alto, 'Bip01_Head', [6, 0, 0]).addScaledVector(f, 0.09).add(V(0, 0.05, 0)); const d = f.clone().applyAxisAngle(V(0, 1, 0), -0.55); camSet(vl(a.clone().addScaledVector(d, 1.25), a.clone().addScaledVector(d, 0.85), ss(u)), a, lerp(30, 24, ss(u))); },
  act(t, lt, u) { officeBase(t); bossSeated(t, Math.PI * 0.2, {}); altoStand(t, -3.6, 2.2, Math.PI / 2 - 0.4, { wide: 0.9 * sm(lt / 0.25), brows: 0.9, jaw: 0.12 }, idleLayers(C.alto, t, 'm_idle_breathe_01'), { breath: 0.2 }); postP({ vignette: 0.45, warm: 0.04 }); dofTo(OP(-3.6, 2.2, 1.64), 1.5); },
});
// flashback montage (desaturated, re-using earlier shots)
shot(53.65, 54.1, 'FB1', { flash: { shot: 'S1d2 slowmo orbit', lt0: 0.12, rate: 0.6 } });
shot(54.1, 54.55, 'FB2', { flash: { shot: 'C2 cyclist', lt0: 0.2, rate: 1.0 } });
shot(54.55, 55.0, 'FB3', { flash: { shot: 'S3b my goodness', lt0: 0.3, rate: 1.0 } });
shot(55.0, 56.55, 'S4h wait you', {
  cam(lt, u) { const a = OP(-3.6, 2.2, 1.62); camSet(vl(a.clone().add(V(1.3, 0.05, -0.85)), a.clone().add(V(1.0, 0.03, -0.65)), ss(u)), a, 26, 0.02); },
  act(t, lt, u) { officeBase(t); bossSeated(t, Math.PI * 0.2, {}); altoStand(t, -3.6, 2.2, Math.PI / 2 - 0.4, { wide: 0.8, brows: 0.9 }, idleLayers(C.alto, t, 'm_idle_breathe_01', 'm_gestic_talk_excited_01', 0.6 * sm((lt - 0.5) / 0.3), lt), { ...headTo(C.alto, OP(4.3, 0.6).x, 141.2, OP(4.3, 0.6).z) }); postP({ warm: 0.05 }); dofTo(OP(-3.6, 2.2, 1.62), 1.0); },
});
shot(56.55, 57.75, 'S4i we meet again', {
  cam(lt, u) { const b = OP(4.2, 0.6, 1.25); camSet(vl(OP(2.2, -0.2, 1.4), OP(2.6, 0.0, 1.35), ss(u)), b, 28, -0.02); },
  act(t, lt, u) { officeBase(t); bossSeated(t, Math.PI * 0.12, { smile: 0.7, head: headTo(C.boss, OP(-3.6, 2.2).x, 141.6, OP(-3.6, 2.2).z, 0.6) }); altoStand(t, -3.6, 2.2, Math.PI / 2 - 0.4); postP({ warm: 0.07, bloom: 0.75 }); dofTo(OP(4.2, 0.6, 1.25), 1.0); },
});
shot(57.75, 59.4, 'S4j hold up', {
  cam(lt, u) { const a = OP(-2.6, 1.6, 0); const [p, l] = orbit(a, 2.4, 1.6, lerp(1.0, 1.45, ss(u)), 1.6); camSet(p, l, 30); },
  act(t, lt, u) { officeBase(t); bossSeated(t, Math.PI * 0.12, { smile: 0.5 }); altoStand(t, -2.6 + Math.min(lt, 0.8) * 0, 1.6, Math.PI / 2 - 0.3, { brows: 0.7, squint: 0.3 }, null, { ...headTo(C.alto, OP(4.3, 0.6).x, 141.2, OP(4.3, 0.6).z) }); postP({ warm: 0.08, exposure: 0.76, contrast: 1.12 }); dofTo(OP(-2.6, 1.6, 1.6), 0.8); },
});
shot(59.4, 62.65, 'S4k indeed', {
  cam(lt, u) { const b = OP(4.3, 0.6, 0); const [p, l] = orbit(b, lerp(3.4, 2.6, ss(u)), 1.4, -Math.PI / 2 - lerp(0.55, 0.25, u), 1.15); camSet(p, l, 32, 0.02); },
  act(t, lt, u) { officeBase(t); bossSeated(t, Math.PI * 0.12, { smile: 0.45 }); altoStand(t, -2.6, 1.6, Math.PI / 2 - 0.3, {}, null, { ...headTo(C.alto, OP(4.3, 0.6).x, 141.2, OP(4.3, 0.6).z) }); postP({ warm: 0.07, bloom: 0.75 }); dofTo(OP(4.3, 0.6, 1.2), 0.6); },
});
shot(62.65, 64.55, 'S4l awkward', {
  cam(lt, u) { const a = OP(-2.6, 1.6, 1.6); camSet(vl(a.clone().add(V(1.1, 0.0, -0.4)), a.clone().add(V(0.8, 0.0, -0.3)), ss(u)), a, 26, -0.03); },
  act(t, lt, u) { officeBase(t); bossSeated(t, Math.PI * 0.12, { smile: 0.5 }); altoStand(t, -2.6, 1.6, Math.PI / 2 - 0.3, { smile: 0.3, brows: 0.6, squint: 0.4 }, idleLayers(C.alto, t, 'm_idle_breathe_01', 'm_idle_scratch_head_01', 0.9, 0.4 + lt)); postP({ warm: 0.08, exposure: 0.76, contrast: 1.12 }); dofTo(OP(-2.6, 1.6, 1.6), 1.0); },
});
shot(64.55, 65.4, 'S4m boss laughs', {
  cam(lt, u) { camSet(vl(OP(1.2, 3.4, 1.75), OP(1.6, 3.0, 1.7), u), OP(4.3, 0.6, 1.3), 34); },
  act(t, lt, u) { officeBase(t); bossSeated(t, Math.PI * 0.12, { smile: 0.95, squint: 0.4 }, [L1('m_sit_chair_breathe_01|L', t, 1), L1('m_sit_chair_breathe_01|U', t, 0.3), L1('m_gestic_laugh_low|U', 0.4 + lt, 0.7)]); altoStand(t, -2.6, 1.6, Math.PI / 2 - 0.3, { smile: 0.4 }); postP({ warm: 0.07 }); },
});

// ---------- SCENE 5: THE TWIST (boss standing, Alto seated) ----------
const BST = [3.4, 2.2];   // boss standing spot (beside desk, window light behind)
shot(65.4, 68.4, 'S5a before we begin', {
  cam(lt, u) { const [p, l] = orbit(OP(1.0, 1.2, 0), lerp(5.0, 4.3, ss(u)), 1.7, lerp(-2.3, -2.0, u), 1.2); camSet(p, l, 36, 0.02); },
  act(t, lt, u) {
    officeBase(t);
    const st = sm(lt / 0.8);
    if (lt < 0.8) { bossSeated(t, Math.PI * 0.12, { smile: 0.4 }, [L1('m_sit_chair_breathe_01', t, 1)]); C.boss.root.position.y += st * 0.0; }
    else bossStand(t, BST[0], BST[1], yawTo(BST[0], BST[1], 1.6, 0.6), { smile: 0.35 }, 'm_invite_sit');
    altoStand(t, -1.2 + ss(clamp((lt - 1.2) / 1.6)) * 2.2, 1.6 - ss(clamp((lt - 1.2) / 1.6)) * 1.0, Math.PI / 2 - 0.3, { brows: 0.5 }, lt > 1.2 && lt < 2.8 ? walkLayers('m_walk_slow_01', lt * 0.9) : null);
    postP({ warm: 0.07, bloom: 0.75 }); dofTo(OP(2, 1.2, 1.4), 0.25);
  },
});
const BOSSY = () => yawTo(BST[0], BST[1], 1.6, 0.6);
function scene5(t, bossFace = {}, altoFace = {}, talk = 'm_gestic_talk_neutral_01', altoLayers = null, altoAdd = {}) {
  officeBase(t);
  bossStand(t, BST[0], BST[1], BOSSY(), bossFace, talk, headTo(C.boss, OP(1.5, 0.6).x, 141.25, OP(1.5, 0.6).z, 0.7));
  altoSeated(t, altoFace, altoLayers, { ...headTo(C.alto, OP(BST[0], BST[1]).x, 141.7, OP(BST[0], BST[1]).z, 0.8), ...altoAdd });
}
shot(68.4, 71.8, 'S5b hundreds of candidates', {
  cam(lt, u) { const [p, l] = orbit(OP(BST[0], BST[1], 0), lerp(2.5, 2.1, u), 1.55, BOSSY() + lerp(0.75, 0.45, ss(u)), 1.55); camSet(p, l, 30); },
  act(t, lt, u) { scene5(t, { smile: 0.2 }, { brows: 0.4 }, 'm_gestic_talk_neutral_03'); postP({ warm: 0.07, bloom: 0.8 }); dofTo(OP(BST[0], BST[1], 1.62), 0.8); },
});
shot(71.8, 76.25, 'S5c rehearsed answers', {
  cam(lt, u) { const m = OP(2.4, 1.3, 0); const [p, l] = orbit(m, 4.2, lerp(2.4, 1.6, ss(u)), lerp(-1.0, -0.4, u) - Math.PI / 2, 1.1); camSet(p, l, 36, 0.01); },
  act(t, lt, u) { scene5(t, { smile: 0.15 }, { brows: 0.3 }, 'm_gestic_talk_self_assured_01'); postP({ warm: 0.07, bloom: 0.8 }); dofTo(OP(2.4, 1.3, 1.3), 0.25); },
});
shot(76.25, 79.95, 'S5d far more important', {
  cam(lt, u) { const b = OP(BST[0], BST[1], 1.62); const d = V(Math.sin(BOSSY()), 0, Math.cos(BOSSY())); camSet(vl(b.clone().addScaledVector(d, 1.9).add(V(0.4, -0.05, -0.3)), b.clone().addScaledVector(d, 1.1).add(V(0.25, -0.03, -0.2)), ss(u)), b, lerp(30, 24, ss(u))); },
  act(t, lt, u) { scene5(t, { smile: 0.1, brows: 0.2 }, {}, 'm_gestic_thoughtful_01'); postP({ warm: 0.08, bloom: 0.85, vignette: 0.35 }); dofTo(OP(BST[0], BST[1], 1.62), 1.2); },
});
shot(79.95, 83.7, 'S5e alto listening (VO)', {
  cam(lt, u) { const a = OP(1.48, 0.6, 1.25); camSet(vl(a.clone().add(V(1.0, 0.1, 0.55)), a.clone().add(V(0.7, 0.06, 0.38)), ss(u)), a, 24, -0.02); },
  act(t, lt, u) { scene5(t, {}, { brows: 0.5, lookY: 0.1 }, 'm_gestic_talk_neutral_02'); postP({ warm: 0.06, vignette: 0.35 }); dofTo(OP(1.48, 0.6, 1.25), 1.3); },
});
shot(83.7, 88.3, 'S5f without expecting', {
  cam(lt, u) { const a = OP(1.48, 0.6, 1.25), b = OP(BST[0], BST[1], 1.62); const d = b.clone().sub(a).setY(0).normalize(); const sd = V(d.z, 0, -d.x);
    const p = a.clone().addScaledVector(d, lerp(-0.75, -0.55, ss(u))).addScaledVector(sd, lerp(-0.42, -0.34, u)).add(V(0, 0.22, 0)); camSet(p, b.clone().add(V(0, -0.1, 0)), lerp(32, 27, ss(u)), 0.01); },
  act(t, lt, u) { scene5(t, { smile: 0.15 }, { brows: 0.3 }, 'm_gestic_talk_relaxed_02'); postP({ warm: 0.07, bloom: 0.8 }); dofTo(OP(BST[0], BST[1], 1.6), 0.4); },
});
shot(88.3, 90.8, 'S5g just a wallet', {
  cam(lt, u) { const a = OP(1.48, 0.6, 1.3); camSet(vl(a.clone().add(V(1.3, 0.15, -0.6)), a.clone().add(V(1.0, 0.12, -0.45)), ss(u)), a, 27, 0.02); },
  act(t, lt, u) { scene5(t, {}, { smile: 0.35, lookY: -0.4, brows: 0.3 }, 'm_gestic_listen_neutral_01', null, { headPitch: 0.25, headYaw: -0.2 }); postP({ warm: 0.08, exposure: 0.76, contrast: 1.12 }); dofTo(OP(1.48, 0.6, 1.25), 1.2); },
});
shot(90.8, 95.4, 'S5h character revealed', {
  cam(lt, u) { const b = OP(BST[0], BST[1], 0); const [p, l] = orbit(b, lerp(2.0, 1.45, ss(u)), 1.6, BOSSY() + lerp(-0.6, -0.25, u), 1.6); camSet(p, l, 28, -0.015); },
  act(t, lt, u) { scene5(t, { smile: 0.25 * sm((lt - 1.2) / 0.6), brows: 0.15 }, {}, 'm_gestic_thoughtful_01'); postP({ warm: 0.1, bloom: 0.9, vignette: 0.36 }); dofTo(OP(BST[0], BST[1], 1.62), 1.2); },
});
shot(95.4, 98.7, 'S5i bring to our company', {
  cam(lt, u) { const a = OP(1.48, 0.6, 1.3), b = OP(BST[0], BST[1], 1.62); const d = b.clone().sub(a).setY(0).normalize(); const sd = V(d.z, 0, -d.x);
    const p = a.clone().addScaledVector(d, lerp(-1.0, -0.75, ss(u))).addScaledVector(sd, lerp(0.62, 0.5, u)).add(V(0, 0.32, 0)); camSet(p, b.clone().add(V(0, -0.12, 0)), lerp(32, 26, ss(u)), -0.01); },
  act(t, lt, u) { scene5(t, { smile: 0.4 }, { brows: 0.5 * sm((lt - 1) / 1) }, 'm_gestic_talk_neutral_01'); postP({ warm: 0.08, bloom: 0.8 }); dofTo(OP(2.4, 1.2, 1.3), 0.25); },
});
shot(98.7, 101.4, 'S5j does this mean', {
  cam(lt, u) { const a = OP(1.48, 0.6, 1.25); camSet(vl(a.clone().add(V(1.2, 0.08, 0.45)), a.clone().add(V(0.85, 0.05, 0.32)), ss(u)), a, 25); },
  act(t, lt, u) { scene5(t, {}, { wide: 0.5, brows: 0.8 }, 'm_gestic_listen_accept_01', talkBody(C.alto, t, 'alto', 'm_sit_chair_breathe_01', 'm_sit_chair_gestic_shrug_02' in C.clips ? 'm_sit_chair_gestic_shrug_02' : 'm_sit_chair_gestic_shrug_01', null, { gmax: 0.6 })); postP({ warm: 0.08, exposure: 0.76, contrast: 1.12 }); dofTo(OP(1.48, 0.6, 1.25), 1.2); },
});
shot(101.4, 105.05, 'S5k first impression', {
  cam(lt, u) { const b = OP(BST[0], BST[1], 1.6); const d = V(Math.sin(BOSSY()), 0, Math.cos(BOSSY())); camSet(vl(b.clone().addScaledVector(d, 2.4).add(V(-0.5, 0, 0.4)), b.clone().addScaledVector(d, 1.5).add(V(-0.3, 0, 0.25)), ss(u)), b, 28, 0.015); },
  act(t, lt, u) { scene5(t, { smile: 0.75 }, {}, 'm_gestic_talk_relaxed_01'); postP({ warm: 0.1, bloom: 0.9 }); dofTo(OP(BST[0], BST[1], 1.6), 1.0); },
});
shot(105.05, 106.9, 'S5l no way bro', {
  cam(lt, u) { const a = OP(1.48, 0.6, 1.25); camSet(vl(a.clone().add(V(1.35, 0.2, 0.55)), a.clone().add(V(1.05, 0.15, 0.42)), ss(u)), a, 27, 0.015); },
  act(t, lt, u) {
    officeBase(t);
    const b = C.boss; const lp = lt > 0.85 ? sm((lt - 0.85) / 0.2) : 0;
    show(b); put(b, OP(BST[0], BST[1]).x, 140, OP(BST[0], BST[1]).z, BOSSY()); act(b, t, [L1('m_idle_breathe_01|L', t, 1), L1('m_idle_breathe_01|U', t, 1 - lp * 0.8), L1('m_gestic_laugh_low|U', 0.3 + lt, Math.max(0.001, lp * 0.8))], { smile: 0.9, squint: 0.3 * lp }, { breath: 0.6 });
    altoSeated(t, { smile: 0.85 * sm(lt / 0.4), wide: 0.4, brows: 0.6 }, null, { ...headTo(C.alto, OP(BST[0], BST[1]).x, 141.7, OP(BST[0], BST[1]).z, 0.8) });
    postP({ warm: 0.1, bloom: 0.85 }); dofTo(OP(2.0, 1.0, 1.3), 0.25);
  },
});

// ---------- SCENE 6: ENDING ----------
const EXT = () => V(C.HQ.x - 4, SIDE, -12.2);   // south sidewalk in front of the HQ plaza, parked cars along the kerb
shot(106.9, 109.0, 'S6a exit', {
  cam(lt, u) { const e = EXT(); camSet(vl(V(e.x + 6.5, 0.55, e.z + 3.6), V(e.x + 4.8, 0.8, e.z + 3.2), ss(u)), V(e.x - 0.5, lerp(4.5, 2.2, u), e.z - 6), 46, 0.04); },
  act(t, lt, u) {
    streetWorld(t, EXT(), { avoid: [[EXT().x, EXT().z, 3]], focus: EXT(), shadow: 30 });
    const a = C.alto; show(a); const e = EXT(); const d = lt * 1.3; put(a, e.x + d * 0.6, SIDE, e.z - 3 + d * 0.8, 0.65);
    act(a, t, walkLayers('m_walk_cool_01', d), { smile: 0.5 }, {}); phonesOn('neck', a); C.phone.visible = false;
    postP({ bloom: 1.0, warm: 0.1, exposure: 1.05 });
  },
});
shot(109.0, 110.4, 'S6b headphones on', {
  cam(lt, u) { const e = EXT(); const a = V(e.x + 1.65, SIDE, e.z - 0.8); const [p, l] = orbit(a, 1.7, 1.75, lerp(0.35, -0.35, ss(u)) + 0.65 + Math.PI, 1.72); camSet(p, l, 30, -0.03); },
  act(t, lt, u) {
    streetWorld(t, EXT(), { avoid: [[EXT().x + 1.6, EXT().z - 0.8, 2.5]], focus: EXT() });
    const a = C.alto; show(a); const e = EXT(); put(a, e.x + 1.65, SIDE, e.z - 0.8, 0.65 + Math.PI);
    const up = sm((lt - 0.7) / 0.4);
    act(a, t, idleLayers(a, t, 'm_headphones_idle'), { smile: 0.6 * up + 0.3, lookY: 0.5 * up }, { headPitch: -0.45 * up, breath: 0.8 });
    phonesOn(lt < 0.55 ? 'neck' : 'head', a);
    postP({ bloom: 1.0, warm: 0.1 }); dofTo(V(e.x + 1.65, 1.75, e.z - 0.8), 0.9);
  },
});
shot(110.4, 111.65, 'S6c welcome message', {
  cam(lt, u) { const e = EXT(); const a = V(e.x + 1.65, SIDE, e.z - 0.8); camSet(V(a.x + 0.45, 1.75, a.z - 0.55), V(a.x + 0.1, 1.3, a.z - 0.15), lerp(30, 24, ss(u))); },
  act(t, lt, u) {
    streetWorld(t, EXT(), { avoid: [[EXT().x + 1.6, EXT().z - 0.8, 2.5]], focus: EXT() });
    const a = C.alto; show(a); const e = EXT(); put(a, e.x + 1.65, SIDE, e.z - 0.8, 0.65 + Math.PI);
    act(a, t, idleLayers(a, t, 'm_idle_breathe_01', 'm_cell_phone_textmessage', 1, 1.5 + lt), { smile: 0.4 + 0.4 * sm((lt - 0.4) / 0.4), lookY: -0.5 }, { headPitch: 0.35 });
    phonesOn('head', a); inHand(C.phone, a, 'R', [9, 2, 2], [Math.PI / 2, 0, 0]);
    C.storyState.phoneUI = { t0: 110.5, t1: 111.65, app: 'MESSAGES', time: 'now', title: 'Welcome to the team! 🎉', sub: 'Novara Group HR', icon: '#34c759', glyph: '✉', y: 300, ka: 'კეთილი იყოს შენი მობრძანება გუნდში! 🎉' };
    postP({ bloom: 0.9, warm: 0.1 }); dofTo(V(e.x + 1.65, 1.3, e.z - 0.8), 1.0);
  },
});
shot(111.65, 113.55, 'S6d not a waste', {
  cam(lt, u) { const e = EXT(); const a = V(e.x + 1.65, SIDE + 1.62, e.z - 0.8); const d = V(Math.sin(0.65 + Math.PI), 0, Math.cos(0.65 + Math.PI)); camSet(vl(a.clone().addScaledVector(d, 1.5).add(V(0.4, -0.1, 0)), a.clone().addScaledVector(d, 1.05).add(V(0.3, -0.08, 0)), ss(u)), a, 28, 0.02); },
  act(t, lt, u) {
    streetWorld(t, EXT(), { avoid: [[EXT().x + 1.6, EXT().z - 0.8, 2.5]], focus: EXT() });
    const a = C.alto; show(a); const e = EXT(); put(a, e.x + 1.65, SIDE, e.z - 0.8, 0.65 + Math.PI);
    act(a, t, talkBody(a, t, 'alto', 'm_idle_breathe_01', 'm_gestic_talk_cool', null, { gmax: 0.5 }), { smile: 0.55 }, { breath: 0.8 });
    phonesOn('head', a); C.phone.visible = false;
    postP({ bloom: 1.0, warm: 0.12 }); dofTo(a, 1.0);
  },
});
shot(113.55, 118.9, 'S6e walk away + crane', {
  cam(lt, u) {   // Alto walks toward a low tracking camera (parked cars + traffic behind him), then the camera cranes up over the street
    const e = EXT(); const ax = e.x + 1.65 - lt * 1.3; const k = ss(clamp((u - 0.32) / 0.68));
    const p = vl(V(ax - 3.6, 1.25, e.z - 2.0), V(ax - 12, 46, e.z + 26), k), l = vl(V(ax, 1.15, e.z - 0.4), V(ax + 2, 0, e.z + 2), k);
    camSet(p, l, lerp(40, 46, u), 0);
  },
  act(t, lt, u) {
    const e = EXT(); const ax = e.x + 1.65 - lt * 1.3;
    streetWorld(t, V(ax, 0, 0), { avoid: [[ax, e.z - 0.6, 2.0]], focus: V(ax, 0, e.z), shadow: lerp(25, 70, u) });
    const a = C.alto; show(a); put(a, ax, SIDE, e.z - 0.6, -Math.PI / 2);
    act(a, t, walkLayers('m_walk_cool_01', lt * 1.3), { smile: 0.5 }, {}); phonesOn('head', a); C.phone.visible = false;
    postP({ bloom: 1.0, warm: 0.12, fade: sm((lt - 4.65) / 0.7), tilt: 0.5 * sm((u - 0.4) / 0.6) });
  },
});
shot(118.9, 130.4, 'Phrases', {
  cam(lt, u) { const x = lerp(-20, 30, u); camSet(V(x, 34, 46), V(x + 18, 0, 0), 42); },
  act(t, lt, u) { streetWorld(t, V(lerp(-20, 30, u) + 15, 0, 0), { noPeds: false, shadow: 70, focus: V(lerp(-20, 30, u) + 15, 0, 0) }); postP({ tilt: 0.9, tiltCenter: 0.5, bloom: 0.6 }); C.storyState.phrases = { t0: 118.9, dur: 11.5 }; C.storyState.noSubs = true; },
});
shot(130.4, 134.5, 'Title', {
  cam(lt, u) { const h = V(C.HQ.x - 20, 0, C.HQ.z + 30); const a = 2.3 + lt * 0.06; camSet(V(h.x + Math.sin(a) * 150, lerp(120, 100, u), h.z + Math.cos(a) * 150), h.clone().add(V(0, 30, 0)), 44); },
  act(t, lt, u) { streetWorld(t, V(C.HQ.x, 0, 0), { noPeds: true, shadow: 90, focus: V(C.HQ.x, 0, C.HQ.z + 20) }); postP({ tilt: 0.7, tiltCenter: 0.45, bloom: 0.9, exposure: 0.8 }); C.storyState.title = { t0: 130.4 }; C.storyState.noSubs = true; },
});

// -------------------------------------------------------------------------------------------
function findShot(t) { for (const s of SHOTS) if (t >= s.t0 && t < s.t1) return s; return SHOTS[SHOTS.length - 1]; }
function byName(n) { return SHOTS.find(s => s.name === n); }

export function apply(ctx, t, { camOnly = false, sameShotAs = null } = {}) {
  // previous-frame camera is evaluated inside the shot that the current frame uses (no blur across cuts)
  let s = findShot(Math.max(0, camOnly && ctx._nextT !== undefined ? ctx._nextT : t));
  let lt = t - s.t0, u = clamp(lt / (s.t1 - s.t0));
  let mono = 0;
  if (s.flash) { const ref = byName(s.flash.shot); mono = 1; lt = s.flash.lt0 + lt * s.flash.rate; s = ref; u = clamp(lt / (s.t1 - s.t0)); }
  const wl = s.warp ? s.warp(lt) : lt;
  if (camOnly) { s.cam(lt, u, wl); return {}; }
  ctx.storyState = {};
  for (const c of [ctx.alto, ctx.boss, ctx.recep, ...ctx.peds]) { c.root.visible = false; c.root.rotation.z = 0; c.root.rotation.x = 0; }
  ctx.phones.visible = false; ctx.phone.visible = false; ctx.wallet.visible = false;
  s.act(s.t0 + lt, lt, u, wl);
  s.cam(lt, u, wl);
  if (mono) { ctx.post.params.mono = 1; ctx.post.params.vignette = 0.55; ctx.post.params.exposure = 1.1; ctx.post.params.flash = 0.15; ctx.storyState.noSubs = true; }
  return { shot: s.name };
}
export function shotList() { return SHOTS.map(s => [s.t0, s.t1, s.name]); }
