import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildSky, buildEnv, buildStreet, buildInteriors, SUN_DIR, CROSS_X, CROSS_HALF, PLAZA_X, HQ, OFFICE_Y } from './world.js';
import { makeCar, setBrake, spinWheels, loadFerrari, spinFerrari } from './cars.js';
import { Character, loadClip } from './character.js';
import { Post } from './post.js';
import { Overlay } from './overlay.js';
import * as STORY from './story.js';
import { stylize, pedStyle } from './stylize.js';

const q = new URLSearchParams(location.search);
const SCALE = +(q.get('scale') || 1);
const W = Math.round(1080 * SCALE), H = Math.round(1920 * SCALE);

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
document.body.appendChild(renderer.domElement);
renderer.domElement.style.display = 'none';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 3000);
const sky = buildSky(scene);
scene.environment = buildEnv(renderer);
scene.fog = new THREE.Fog(0xb9cfe6, 400, 2600);

// lights: golden sun + sky fill
const sun = new THREE.DirectionalLight(0xfff1dc, 3.2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);
const hemi = new THREE.HemisphereLight(0xb8d4f4, 0x6a6258, 0.3); scene.add(hemi);
scene.environmentIntensity = 0.42;

const street = buildStreet(scene);
const inter = buildInteriors(scene);

// ---------------- cars & traffic ----------------
const colors = [0xc9ccd1, 0xf4f4f2, 0xc0141a, 0x1f5fbf, 0x111214, 0x8a9096, 0xf4f4f2, 0xc9ccd1, 0x2a4f9a, 0xa81c22, 0x3a3d42, 0xdedfe2];
const types = ['sedan', 'hatch', 'sedan', 'taxi', 'hatch', 'suv', 'sedan', 'hatch', 'sedan', 'suv'];
const traffic = [];
const lanes = [
  { axis: 'x', dir: 1, c: 1.75, v: 9.5 }, { axis: 'x', dir: 1, c: 4.7, v: 7.5 },
  { axis: 'x', dir: -1, c: -1.75, v: 10 }, { axis: 'x', dir: -1, c: -4.7, v: 8 },
];
let ci = 0;
for (const [li, L] of lanes.entries()) {
  const n = 13;
  for (let k = 0; k < n; k++) {
    const type = (li === 1 && k === 4) ? 'bus' : types[(ci * 5 + k) % types.length];
    const car = makeCar(type, type === 'taxi' ? 0xf3c316 : colors[(ci * 7) % colors.length]); ci++;
    car.userData.lane = L; car.userData.off = k * 46 + (li * 17) % 23 + (k % 3) * 6;
    scene.add(car); traffic.push(car);
  }
}
// cross-street queue (red light for them while peds cross) - idling cars, engine shake
const crossQueue = [];
for (let k = 0; k < 5; k++) {
  const car = makeCar(types[(k * 3) % types.length], colors[(k * 5 + 3) % colors.length]);
  car.position.set(CROSS_X - 3.4 + (k % 2 ? -0 : 0), 0, -16.5 - k * 6.4); car.rotation.y = 0; // facing +Z (northbound)
  car.userData.queue = k; scene.add(car); crossQueue.push(car);
  const car2 = makeCar(types[(k * 5 + 1) % types.length], colors[(k * 3 + 1) % colors.length]);
  car2.position.set(CROSS_X + 3.4, 0, 16.5 + k * 6.4); car2.rotation.y = Math.PI; car2.userData.queue = k; scene.add(car2); crossQueue.push(car2);
}
const ferrari = await loadFerrari(0xd41010); scene.add(ferrari);
const braker = makeCar('sedan', 0xb3111b, { hero: true }); scene.add(braker); // the car that brakes for Alto: close-up "hero" detail level
// parked cars along both curbs (parking lane |z| 5.9..7.6), like the reference main street
const parked = [];
{
  let seed = 977; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ptypes = ['sedan', 'hatch', 'sedan', 'suv', 'hatch', 'sedan', 'hatch'];
  const pcols = [0xc9ccd1, 0xf4f4f2, 0x1f5fbf, 0x111214, 0x8a9096, 0xb3111b, 0x2a4f9a, 0x3a3d42, 0xdedfe2, 0x6d1d24, 0x24543a, 0xd8cdb4];
  for (const side of [1, -1]) {
    let x = -60;
    while (x < 205) {
      const type = ptypes[Math.floor(rr() * ptypes.length)], len = type === 'hatch' ? 4.0 : 4.7;
      const near = (lo, hi) => x + len > lo && x - len < hi;
      // keep the intersection + crosswalks, the plaza drop-off and the hydrants' kerb clear; leave random gaps
      if (near(CROSS_X - CROSS_HALF - 6, CROSS_X + CROSS_HALF + 6) || (side > 0 && near(PLAZA_X - 6, PLAZA_X + 6)) || rr() < 0.22) { x += 6 + rr() * 4; continue; }
      const car = makeCar(type, pcols[Math.floor(rr() * pcols.length)], { noDriver: true });
      car.position.set(x, 0, side * (6.72 + (rr() - 0.5) * 0.12)); car.rotation.y = (side > 0 ? Math.PI / 2 : -Math.PI / 2) + (rr() - 0.5) * 0.025;
      car.userData.parked = true; if (car.userData.glow) car.userData.glow.visible = false;
      car.traverse(m => { m.matrixAutoUpdate = false; m.updateMatrix(); });
      scene.add(car); parked.push(car);
      x += len + 0.9 + rr() * 1.4;
    }
  }
}

// bicycle (procedural) for the near-miss
const bike = new THREE.Group(); scene.add(bike);
{
  const fm = new THREE.MeshStandardMaterial({ color: 0x0fb3a0, metalness: 0.6, roughness: 0.35 });
  const tm = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 });
  for (const z of [-0.52, 0.52]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 8, 32), tm); w.rotation.y = Math.PI / 2; w.position.set(0, 0.35, z); bike.add(w); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.01, 24), new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 1, roughness: .3, transparent: true, opacity: .35 })); hub.rotation.z = Math.PI / 2; hub.position.copy(w.position); bike.add(hub); }
  const bar = (a, b) => { const d = new THREE.Vector3().subVectors(b, a); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, d.length(), 6), fm); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); bike.add(m); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  bar(V(0, .35, -.52), V(0, .45, -.05)); bar(V(0, .45, -.05), V(0, .9, -.15)); bar(V(0, .9, -.15), V(0, .88, .38)); bar(V(0, .88, .38), V(0, .45, -.05)); bar(V(0, .88, .38), V(0, .35, .52)); bar(V(0, .35, -.52), V(0, .9, -.15)); bar(V(-.25, 1.05, .42), V(.25, 1.05, .42)); bar(V(0, .88, .38), V(0, 1.05, .42));
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.25), tm); seat.position.set(0, 0.95, -0.17); bike.add(seat);
  bike.traverse(n => { if (n.isMesh) n.castShadow = true; });
}

// ---------------- characters ----------------
const [alto, boss, recep] = await Promise.all([
  Character.create('Male_Adult_10', { facial: true, sty: true }),
  Character.create('Business_Male_03', { facial: true, sty: true }),
  Character.create('Business_Female_01', { facial: true, sty: true }),
]);
stylize(alto, { hair: 'alto', pixar: true, toyFace: true, lid: 0.42, smirk: 0.5, smile: 0.25, browW: 11 });   // owner's pick: old drawn toy face + new messy hair, roomy hood, earbuds
stylize(boss, { hair: 'boss', bossHead: true, lid: 0.45, smile: 0.2 });   // sculpted head from the owner's reference portrait
stylize(recep, { hair: 'bob', hairColor: 0x3a2418, lid: 0.12, smile: 0.35 });
alto.seed = 0.4; boss.seed = 1.9; recep.seed = 2.7;
[alto, boss, recep].forEach(c => scene.add(c.root));
// headphones for Alto (around neck / on head) attached to neck bone
const phones = new THREE.Group();
{
  const hm = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.35, metalness: 0.4 });
  const am = new THREE.MeshStandardMaterial({ color: 0xd9d9d9, roughness: 0.3, metalness: 0.8 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 8, 32, Math.PI * 1.15), hm); band.rotation.z = -Math.PI * 0.075; phones.add(band);
  for (const s of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.035, 24), hm); cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.105, -0.01, 0); phones.add(cup); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 6, 24), am); ring.rotation.y = Math.PI / 2; ring.position.set(s * 0.123, -0.01, 0); phones.add(ring); }
  phones.traverse(n => { if (n.isMesh) { n.castShadow = true; n.visible = false; } });   // Alto now wears white wired earbuds (built with his head)
}
scene.add(phones);
// wallet + phone props
const wallet = new THREE.Group();
{ // bifold leather wallet (close-up prop in the slow-motion drop): grained leather, contrast stitching, cards + a banknote peeking out
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#5a3418'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) { const v = Math.random() * 44 - 22; g.fillStyle = `rgba(${92 + v},${54 + v},${26 + v},0.55)`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  g.strokeStyle = '#d2ab80'; g.setLineDash([7, 5]); g.lineWidth = 3; g.strokeRect(14, 14, 228, 228);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const lm = new THREE.MeshPhysicalMaterial({ map: tx, bumpMap: tx, bumpScale: 0.5, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.45 });
  const half = new RoundedBoxGeometry(0.11, 0.0105, 0.09, 3, 0.0042);
  for (const y of [-0.0056, 0.0056]) { const m = new THREE.Mesh(half, lm); m.position.y = y; wallet.add(m); }
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.0108, 0.0108, 0.088, 16, 1, false, Math.PI, Math.PI), lm); sp.rotation.x = Math.PI / 2; sp.position.x = -0.054; wallet.add(sp);
  [[0x2a5fb8, 0.0028], [0xd9b44a, -0.0008], [0xf2f2ee, -0.0042]].forEach(([col, y], i) => { const cd = new THREE.Mesh(new RoundedBoxGeometry(0.084, 0.0012, 0.054, 2, 0.0005), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: i === 1 ? 0.6 : 0 })); cd.position.set(0.016 + i * 0.002, y, 0.012 - i * 0.008); wallet.add(cd); });
  const bill = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.0009, 0.062), new THREE.MeshStandardMaterial({ color: 0x8fb08a, roughness: 0.8 })); bill.position.set(0.006, 0.0008, -0.016); bill.rotation.y = 0.04; wallet.add(bill);
  wallet.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
}
scene.add(wallet);
const phone = new THREE.Group();
{ const pm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.155, 0.009), new THREE.MeshStandardMaterial({ color: 0x1a1a1c, metalness: 0.6, roughness: 0.3 })); phone.add(pm); const cv = document.createElement('canvas'); cv.width = 256; cv.height = 544; const g2 = cv.getContext('2d');
  const gr = g2.createLinearGradient(0, 0, 256, 544); gr.addColorStop(0, '#2b1d5c'); gr.addColorStop(0.55, '#c2477a'); gr.addColorStop(1, '#f39a55'); g2.fillStyle = gr; g2.fillRect(0, 0, 256, 544);
  g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.font = '600 22px Inter'; g2.fillText('Thursday, May 14', 128, 70); g2.font = '800 78px Inter'; g2.fillText('9:47', 128, 150);
  g2.fillStyle = 'rgba(255,255,255,0.82)'; g2.beginPath(); g2.roundRect(16, 200, 224, 70, 16); g2.fill(); g2.fillStyle = '#ff3b30'; g2.beginPath(); g2.roundRect(28, 214, 40, 40, 9); g2.fill();
  g2.fillStyle = '#111'; g2.textAlign = 'left'; g2.font = '700 17px Inter'; g2.fillText('Job interview', 78, 232); g2.font = '500 15px Inter'; g2.fillText('10:00 AM · Novara', 78, 254);
  const stex = new THREE.CanvasTexture(cv); stex.colorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.145), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: stex, emissiveIntensity: 1.1, roughness: 0.15, metalness: 0 })); sc.position.z = 0.0048; phone.add(sc); phone.userData.screen = sc; }
scene.add(phone);

// pedestrians
const pedNames = ['Male_Adult_01', 'Female_Adult_01', 'Business_Male_01', 'Female_Adult_02', 'Male_Adult_02', 'Business_Female_02', 'Male_Adult_06', 'Female_Adult_04', 'Business_Male_02', 'Female_Adult_05', 'Male_Adult_08', 'Business_Female_03', 'Male_Adult_09', 'Female_Adult_08', 'Male_Adult_11', 'Business_Male_05', 'Male_Adult_14', 'Business_Female_04', 'Male_Adult_16'];
const NPED = +(q.get('peds') || 19);
const peds = await Promise.all(pedNames.slice(0, NPED).map(n => Character.create(n, { sty: true })));
peds.forEach((p, i) => stylize(p, pedStyle(i, /Female/.test(p.name))));
peds.forEach((p, i) => { p.seed = i * 0.37; scene.add(p.root); });

const clipNames = ['m_idle_breathe_01', 'm_idle_breathe_02', 'm_idle_neutral_01', 'm_idle_look_around_01', 'm_walk_neutral_01', 'm_walk_cool_01', 'm_walk_fast_01', 'm_walk_stroll_01', 'm_run_fast_01', 'm_run_neutral_01', 'm_cell_phone_textmessage', 'm_gestic_talk_neutral_01', 'm_gestic_talk_neutral_02', 'm_gestic_talk_neutral_03', 'm_gestic_talk_relaxed_01', 'm_gestic_talk_relaxed_02', 'm_gestic_talk_cool', 'm_gestic_talk_excited_01', 'm_gestic_talk_self_assured_01', 'm_gestic_listen_neutral_01', 'm_gestic_listen_relaxed_01', 'm_gestic_listen_accept_01', 'm_gestic_shrug_01', 'm_gestic_laugh_low', 'm_gestic_laugh_loud', 'm_gestic_thoughtful_01', 'm_invite_sit', 'm_sit_chair_breathe_01', 'm_sit_chair_idle_nervous_01', 'm_sit_chair_idle_neutral_01', 'm_sit_chair_gestic_shrug_01', 'm_sit_chair_gestic_thoughtful', 'm_sit_table_breathe_01', 'm_sit_table_idle_neutral_01', 'm_sit_table_gestic_thoughtful', 'm_sit_table_gestic_shrug_01', 'm_crouch_in', 'm_crouch_idle', 'm_crouch_out', 'm_headphones_idle', 'm_idle_scratch_head_01', 'm_gestic_presentation_right_01', 'm_cell_phone_talk_01', 'f_idle_breathe_01', 'f_idle_neutral_01', 'f_gestic_talk_neutral_01', 'f_gestic_talk_relaxed_01', 'f_invite_sit', 'f_walk_neutral_01', 'f_walk_neutral_02', 'f_walk_fast_01', 'f_walk_stroll_01', 'f_cell_phone_textmessage', 'm_walk_stroll_02', 'f_walk_cool_01', 'm_walk_neutral_02', 'm_walk_slow_01', 'm_run_fast_02', 'm_wave_01', 'm_idle_breathe_03', 'm_idle_neutral_02'];
const clips = {};
await Promise.all(clipNames.map(async n => { clips[n] = await loadClip(n); }));

const post = new Post(renderer, W, H); post.dbg = q.get('dbg') || '';
const overlay = new Overlay(W, H, renderer.domElement);
await overlay.init();
document.body.appendChild(overlay.canvas);

const ctx = { THREE, scene, camera, renderer, sun, hemi, sky, street, inter, traffic, crossQueue, parked, ferrari, braker, bike, alto, boss, recep, peds, phones, wallet, phone, clips, post, overlay, W, H, setBrake, spinWheels, spinFerrari, SUN_DIR, CROSS_X, CROSS_HALF, PLAZA_X, HQ, OFFICE_Y };
await STORY.init(ctx);
console.log('[S] clips ' + ['m_crouch_in','m_crouch_out','m_crouch_idle','m_wave_01','m_invite_sit','f_invite_sit','m_gestic_laugh_low','m_idle_scratch_head_01','m_headphones_idle','m_run_fast_01','m_walk_neutral_01'].map(n => n + ':' + clips[n].duration.toFixed(2)).join(' '));

window.renderFrame = (f) => {
  const fps = 30, tr = f / fps, t = STORY.toStory(tr);   // tr = render time (voices/subs), t = story time (shots)
  // previous camera for motion blur (half-frame shutter)
  ctx._nextT = t; ctx._tr = tr;
  STORY.apply(ctx, STORY.toStory(tr - 0.5 / fps), { camOnly: true });
  camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const prevVP = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const info = STORY.apply(ctx, t, {});
  post.prevVP.copy(info && info.cut ? new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse) : prevVP); post.hasPrev = true;
  // owner: Alto's hair is almost always moving in a light breeze (fringe swinging over the forehead)
  for (const m of alto.sty.head.userData.hairMats || []) {
    m.userData.time.value = tr;
    m.userData.wind.value.set(0.016 * Math.sin(tr * 1.25) + 0.007 * Math.sin(tr * 3.1 + 1.0), 0.005 + 0.004 * Math.sin(tr * 2.3), 0.009 + 0.005 * Math.sin(tr * 1.7 + 0.4));
  }
  // keep the shadow camera around the action
  post.render(scene, camera, { time: f });
  overlay.draw(ctx, t, tr);
  return true;
};
window.frameJPEG = (qual = 0.92) => overlay.canvas.toDataURL('image/jpeg', qual);
window.DURATION = STORY.DURATION; window.__ctx = ctx;
window.READY = true;
