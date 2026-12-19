// City world: golden-morning avenue, intersection, plaza building, HQ tower with reception + executive office
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import * as T from './textures.js';

export const SUN_DIR = new THREE.Vector3(0.62, 0.21, -0.55).normalize(); // low golden sun, ahead-left down the avenue (+X)
export const CROSS_X = 59, CROSS_HALF = 7;   // cross street centre / half width
export const PLAZA_X = 104;                   // modern building where the wallet is returned
export const HQ = { x: 150, z: -40, w: 34, d: 30, h: 190 };
export const OFFICE_Y = 140;                  // executive office floor height (inside HQ)
export const RECEPTION_Y = 0;

const R = T.rng(42);

export function buildSky(scene) {
  const sky = new Sky(); sky.scale.setScalar(4000);
  const u = sky.material.uniforms;
  u.turbidity.value = 5.5; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.006; u.mieDirectionalG.value = 0.86;
  u.sunPosition.value.copy(SUN_DIR).multiplyScalar(1000);
  scene.add(sky); return sky;
}

// environment map with sky + distant city silhouettes so glass reflects buildings
export function buildEnv(renderer) {
  const es = new THREE.Scene();
  const sky = new Sky(); sky.scale.setScalar(900);
  const u = sky.material.uniforms; u.turbidity.value = 5.5; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.006; u.mieDirectionalG.value = 0.86;
  u.sunPosition.value.copy(SUN_DIR).multiplyScalar(1000); es.add(sky);
  const r = T.rng(3);
  const mats = [0x2a3544, 0x3a4656, 0x56606c, 0x1f2833].map(c => new THREE.MeshBasicMaterial({ color: c }));
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2, d = 160 + r() * 200, h = 30 + r() * 170, w = 20 + r() * 40;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mats[i % 4]); m.position.set(Math.cos(a) * d, h / 2 - 10, Math.sin(a) * d); es.add(m);
    if (r() < 0.6) { const lit = new THREE.Mesh(new THREE.BoxGeometry(w * 1.01, h * 0.9, w * 1.01), new THREE.MeshBasicMaterial({ color: 0xffc58a, transparent: true, opacity: 0.08 })); lit.position.copy(m.position); es.add(lit); }
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshBasicMaterial({ color: 0x3b3a3c })); ground.rotation.x = -Math.PI / 2; ground.position.y = -1; es.add(ground);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(es, 0.02, 0.5, 2000);
  return rt.texture;
}

function box(w, h, d, mat, x, y, z, parent, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}

export function buildStreet(scene) {
  const W = new THREE.Group(); W.name = 'street'; scene.add(W);
  const as = T.asphalt();
  const road = new THREE.MeshStandardMaterial({ map: as.map, roughnessMap: as.rough, roughness: 0.85, metalness: 0.0, color: 0xffffff });
  as.map.repeat.set(60, 3); as.rough.repeat.set(60, 3);
  const pv = T.pavers(); pv.repeat.set(160, 4);
  const walk = new THREE.MeshStandardMaterial({ map: pv, roughness: 0.7 });
  const curb = new THREE.MeshStandardMaterial({ color: 0xb9b3aa, roughness: 0.6 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.5 });
  // city ground (between buildings / beyond sidewalks)
  const cityG = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshStandardMaterial({ color: 0x77706a, roughness: 0.95 })); cityG.rotation.x = -Math.PI / 2; cityG.position.set(60, -0.03, 0); cityG.receiveShadow = true; W.add(cityG);
  // main avenue (along X), z in [-8, 8]
  const g1 = new THREE.Mesh(new THREE.PlaneGeometry(600, 16), road); g1.rotation.x = -Math.PI / 2; g1.position.set(60, 0, 0); g1.receiveShadow = true; W.add(g1);
  // cross street (along Z)
  const as2 = T.asphalt(); as2.map.repeat.set(3, 40);
  const road2 = new THREE.MeshStandardMaterial({ map: as2.map, roughness: 0.85 });
  const g2 = new THREE.Mesh(new THREE.PlaneGeometry(CROSS_HALF * 2, 400), road2); g2.rotation.x = -Math.PI / 2; g2.position.set(CROSS_X, 0.004, 0); g2.receiveShadow = true; W.add(g2);
  // sidewalks: north z 8..15, south -15..-8 ; split at cross street
  const segs = [[-240, CROSS_X - CROSS_HALF], [CROSS_X + CROSS_HALF, 360]];
  for (const [a, b] of segs) for (const sz of [1, -1]) {
    const L = b - a;
    const s = new THREE.Mesh(new THREE.BoxGeometry(L, 0.15, 7), walk); s.position.set((a + b) / 2, 0.075, sz * 11.5); s.receiveShadow = true; W.add(s);
    pv.repeat.set(L / 3, 2.3);
    box(L, 0.16, 0.3, curb, (a + b) / 2, 0.08, sz * 8.1, W, false);
  }
  // cross street sidewalks
  for (const sx of [-1, 1]) for (const [a, b] of [[-200, -8], [8, 200]]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(7, 0.15, b - a), walk); s.position.set(CROSS_X + sx * (CROSS_HALF + 3.5), 0.075, (a + b) / 2); s.receiveShadow = true; W.add(s);
  }
  // lane markings
  const dash = new THREE.PlaneGeometry(3, 0.15);
  for (let x = -230; x < 350; x += 9) {
    if (Math.abs(x - CROSS_X) < CROSS_HALF + 4) continue;
    for (const z of [3.6, -3.6]) { const m = new THREE.Mesh(dash, white); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.01, z); W.add(m); }
  }
  for (const [a, b] of segs) for (const z of [0.12, -0.12]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a - 8, 0.1), yellow); m.rotation.x = -Math.PI / 2; m.position.set((a + b) / 2, 0.011, z); W.add(m); }
  // crosswalks (zebra) across the cross street at the north & south sidewalks, and across the avenue
  const zebra = (cx, cz, alongX, len) => {
    for (let i = -len / 2; i < len / 2; i += 1.1) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(alongX ? 0.55 : 3.4, alongX ? 3.4 : 0.55), white); m.rotation.x = -Math.PI / 2;
      m.position.set(alongX ? cx + i : cx, 0.012, alongX ? cz : cz + i); m.receiveShadow = true; W.add(m);
    }
  };
  zebra(CROSS_X, 11.5, true, CROSS_HALF * 2 - 1); zebra(CROSS_X, -11.5, true, CROSS_HALF * 2 - 1);
  zebra(CROSS_X - CROSS_HALF - 2.3, 0, false, 15); zebra(CROSS_X + CROSS_HALF + 2.3, 0, false, 15);
  // stop lines
  for (const sz of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(CROSS_HALF - 0.5, 0.4), white); m.rotation.x = -Math.PI / 2; m.position.set(CROSS_X + sz * 3.4, 0.012, -sz * 14.2); W.add(m); }

  // ---------- buildings along the avenue ----------
  const towers = [];
  const facades = [
    T.facade(1, { tint: [150, 182, 205], mull: [120, 126, 134] }),
    T.facade(2, { tint: [170, 176, 186], mull: [70, 72, 78], cols: 6, rows: 14 }),
    T.facade(3, { tint: [120, 175, 190], mull: [210, 206, 198], band: true, cols: 5, rows: 10 }),
    T.facade(4, { tint: [205, 170, 130], mull: [60, 54, 50], cols: 10, rows: 20 }),
    T.facade(5, { tint: [110, 150, 185], mull: [170, 174, 180], cols: 4, rows: 12 }),
  ];
  const gmats = facades.map(f => new THREE.MeshPhysicalMaterial({ map: f.map, roughnessMap: f.rough, metalnessMap: f.metal, emissiveMap: f.emis, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 1, metalness: 1, envMapIntensity: 1.0, clearcoat: 0.3, clearcoatRoughness: 0.05 }));
  const stoneMat = new THREE.MeshStandardMaterial({ map: T.stoneFacade(7), roughness: 0.8, color: 0xd9c9b3 });
  const podTop = new THREE.MeshStandardMaterial({ color: 0x6d6862, roughness: 0.95 });
  const podMats = [stoneMat, stoneMat, podTop, stoneMat, stoneMat, stoneMat];
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5a5f66, roughness: 0.9 });
  const tower = (x, z, w, d, h, mi, parent = W) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
    const base = 7;
    const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 1, base, d + 1), podMats); podium.position.y = base / 2; podium.castShadow = podium.receiveShadow = true; g.add(podium);
    const m = gmats[mi % gmats.length];
    const geo = new THREE.BoxGeometry(w, h - base, d);
    // scale UVs so facade cells are ~3.5m floors
    const uv = geo.attributes.uv, nrm = geo.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
      const span = ny > 0.5 ? 0 : (nx > 0.5 ? d : w);
      uv.setXY(i, uv.getX(i) * span / 14, uv.getY(i) * (ny > 0.5 ? 0 : (h - base) / 56));
    }
    const t = new THREE.Mesh(geo, m); t.position.y = base + (h - base) / 2; t.castShadow = true; t.receiveShadow = true; g.add(t);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 3, d * 0.7), roofMat); cap.position.y = h + 1.5; g.add(cap);
    towers.push(g); return g;
  };
  // north side (z>15), south side (z<-15)
  let x = -230;
  let i = 0;
  while (x < 330) {
    const w = 18 + R() * 16;
    if (!(x + w > CROSS_X - CROSS_HALF - 6 && x < CROSS_X + CROSS_HALF + 6) && !(x + w > PLAZA_X - 18 && x < PLAZA_X + 18)) {
      tower(x + w / 2, 15 + 2 + 10 + R() * 4, w, 20, 40 + R() * 110, i++);
    }
    x += w + 3 + R() * 4;
  }
  x = -230;
  while (x < 330) {
    const w = 18 + R() * 16;
    if (!(x + w > CROSS_X - CROSS_HALF - 6 && x < CROSS_X + CROSS_HALF + 6) && !(x + w > HQ.x - HQ.w / 2 - 8 && x < HQ.x + HQ.w / 2 + 8)) {
      tower(x + w / 2, -(15 + 2 + 10 + R() * 4), w, 20, 40 + R() * 120, i++);
    }
    x += w + 3 + R() * 4;
  }
  // far towers along the cross street & distance
  for (let k = 0; k < 40; k++) {
    const sx = R() < 0.5 ? -1 : 1;
    const zz = sx * (60 + R() * 260), xx = -150 + R() * 500;
    if (Math.abs(xx - CROSS_X) < 14) continue;
    tower(xx, zz, 20 + R() * 20, 20 + R() * 20, 60 + R() * 160, i++);
  }
  for (let k = 0; k < 10; k++) { tower(CROSS_X + (R() < .5 ? -1 : 1) * (17 + R() * 6), (R() < .5 ? -1 : 1) * (40 + R() * 160), 18, 18, 50 + R() * 120, i++); }

  // ---------- plaza building (modern, low, glass + white fins) ----------
  const plaza = new THREE.Group(); plaza.position.set(PLAZA_X, 0, 24); W.add(plaza);
  const finMat = new THREE.MeshStandardMaterial({ color: 0xc9c0b2, roughness: 0.45 });
  const pg = new THREE.MeshPhysicalMaterial({ color: 0x2a3d4a, metalness: 0.9, roughness: 0.05, envMapIntensity: 1.5, clearcoat: 1 });
  const pmain = box(30, 26, 16, pg, 0, 13, 4, plaza);
  for (let fx = -15; fx <= 15; fx += 1.5) box(0.25, 26, 0.9, finMat, fx, 13, -4.3, plaza);
  box(32, 1.2, 18, finMat, 0, 26.6, 4, plaza);
  box(34, 0.6, 22, finMat, 0, 6.5, 0, plaza); // canopy
  box(9, 5.5, 0.15, new THREE.MeshPhysicalMaterial({ color: 0x223038, metalness: 0.6, roughness: 0.05, transparent: true, opacity: 0.85 }), 0, 2.85, -3.9, plaza); // entrance glass
  const step = new THREE.MeshStandardMaterial({ color: 0xa9a196, roughness: 0.6 });
  box(36, 0.3, 4, step, 0, 0.15, -6.5, plaza);
  // planters
  const planter = new THREE.MeshStandardMaterial({ color: 0x8b8f93, roughness: 0.7 });
  for (const px of [-11, 11]) { box(5, 0.9, 2, planter, px, 0.45, -8, plaza); }

  // ---------- HQ tower ----------
  const hq = new THREE.Group(); hq.position.set(HQ.x, 0, HQ.z); W.add(hq);
  const hqGlass = new THREE.MeshPhysicalMaterial({ map: facades[4].map, roughnessMap: facades[4].rough, metalnessMap: facades[4].metal, roughness: 1, metalness: 1, envMapIntensity: 1.15, clearcoat: 0.6, clearcoatRoughness: 0.03 });
  {
    const geo = new THREE.BoxGeometry(HQ.w, HQ.h, HQ.d);
    const uv = geo.attributes.uv, nrm = geo.attributes.normal;
    for (let i = 0; i < uv.count; i++) { const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i)); const span = ny > 0.5 ? 0 : (nx > 0.5 ? HQ.d : HQ.w); uv.setXY(i, uv.getX(i) * span / 12, uv.getY(i) * (ny > 0.5 ? 0 : HQ.h / 42)); }
    // hollow out the office floor band region: we split tower into below/above office floor and leave a glass band
    const below = OFFICE_Y - 0.4, above = HQ.h - (OFFICE_Y + 5);
    const gb = new THREE.BoxGeometry(HQ.w, below - 9, HQ.d); fixUV(gb, HQ, 42);
    const tb = new THREE.Mesh(gb, hqGlass); tb.position.y = 9 + (below - 9) / 2; tb.castShadow = tb.receiveShadow = true; hq.add(tb);
    const ga = new THREE.BoxGeometry(HQ.w, above, HQ.d); fixUV(ga, HQ, 42);
    const ta = new THREE.Mesh(ga, hqGlass); ta.position.y = OFFICE_Y + 5 + above / 2; ta.castShadow = ta.receiveShadow = true; hq.add(ta);
    // crown
    box(HQ.w * 0.8, 10, HQ.d * 0.8, finMat, 0, HQ.h + 5, 0, hq);
    box(1.2, 30, 1.2, finMat, 0, HQ.h + 25, 0, hq);
  }
  // HQ lobby (ground, 9 m high, glass box) and logo
  const lobbyGlass = new THREE.MeshPhysicalMaterial({ color: 0x9fb4c0, metalness: 0.1, roughness: 0.02, transparent: true, opacity: 0.25, envMapIntensity: 1.4, depthWrite: false });
  box(HQ.w, 9, HQ.d, lobbyGlass, 0, 4.5, 0, hq, false);
  box(HQ.w + 2, 0.8, HQ.d + 2, finMat, 0, 9.2, 0, hq);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), new THREE.MeshStandardMaterial({ map: T.textTexture('NOVARA GROUP', { w: 1400, h: 320, font: '800 170px Inter', color: '#f6f1e6' }), transparent: true, emissive: 0xfff4dd, emissiveIntensity: 0.25, emissiveMap: T.textTexture('NOVARA GROUP', { w: 1400, h: 320, font: '800 170px Inter', color: '#ffffff' }) }));
  logo.position.set(0, 11.5, HQ.d / 2 + 1.05); hq.add(logo);

  // ---------- street props ----------
  const props = new THREE.Group(); W.add(props);
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.9 });
  const leafMs = [0x3b5a26, 0x4a6a2c, 0x5a7434, 0x33502a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  const hash = (x, y, z) => { const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return h - Math.floor(h); };
  const leafGeos = [0, 1, 2].map(k => { const g = new THREE.SphereGeometry(1.25, 18, 14); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 0.86 + 0.22 * Math.sin(x * 3.1 + k) * Math.sin(y * 2.7 + k * 2) * Math.sin(z * 3.3) + 0.08 * hash(Math.round(x * 4), Math.round(y * 4), Math.round(z * 4) + k); p.setXYZ(i, x * n, y * n * 0.85, z * n); } g.computeVertexNormals(); return g; });
  const trees = [];
  const tree = (x, z) => {
    const t = new THREE.Group(); t.position.set(x, 0.15, z);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.17, 3.6, 8), trunkM); tr.position.y = 1.8; tr.castShadow = true; t.add(tr);
    const r = T.rng(Math.abs(x * 13 + z * 7) | 0 + 1);
    for (let k = 0; k < 7; k++) { const l = new THREE.Mesh(leafGeos[k % 3], leafMs[(((k + (x | 0)) % 4) + 4) % 4]); const a = k / 7 * Math.PI * 2; const rr = k === 0 ? 0 : 0.9 + r() * 0.4; l.position.set(Math.cos(a) * rr, 3.9 + (k === 0 ? 1.3 : r() * 1.1), Math.sin(a) * rr); l.scale.setScalar(k === 0 ? 1.1 : 0.7 + r() * 0.35); l.rotation.y = r() * 6; l.castShadow = true; l.receiveShadow = true; t.add(l); }
    const pit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.02, 1.6), new THREE.MeshStandardMaterial({ color: 0x3e3226 })); pit.position.y = 0.01; t.add(pit);
    props.add(t); trees.push(t);
  };
  const poleM = new THREE.MeshStandardMaterial({ color: 0x2b2e33, metalness: 0.6, roughness: 0.4 });
  const lamp = (x, z, dir) => {
    const g = new THREE.Group(); g.position.set(x, 0.15, z);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 7, 8), poleM); p.position.y = 3.5; p.castShadow = true; g.add(p);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.8), poleM); arm.position.set(0, 6.9, -dir * 0.9); g.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.7), poleM); head.position.set(0, 6.85, -dir * 1.7); g.add(head);
    props.add(g);
  };
  for (let x = -220; x < 340; x += 14) {
    if (Math.abs(x - CROSS_X) < CROSS_HALF + 3 || Math.abs(x - PLAZA_X) < 3) continue;
    tree(x, 9.3); tree(x + 7, -9.3);
    if ((x / 14 | 0) % 2 === 0) { lamp(x + 3.5, 8.6, 1); lamp(x + 10.5, -8.6, -1); }
  }
  // benches, bins, bollards near the walk path
  const benchM = new THREE.MeshStandardMaterial({ color: 0x7a5236, roughness: 0.7 });
  for (const bx of [14, 34, 82, 122]) { const b = new THREE.Group(); b.position.set(bx, 0.15, 14.2); box(2, 0.08, 0.5, benchM, 0, 0.45, 0, b); box(2, 0.5, 0.08, benchM, 0, 0.75, 0.25, b); box(0.06, 0.45, 0.45, poleM, -0.9, 0.22, 0, b); box(0.06, 0.45, 0.45, poleM, 0.9, 0.22, 0, b); props.add(b); }
  // traffic lights at the intersection
  const tl = [];
  const tlight = (x, z, rotY) => {
    const g = new THREE.Group(); g.position.set(x, 0.15, z); g.rotation.y = rotY;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 6, 8), poleM); p.position.y = 3; g.add(p);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 4.5), poleM); arm.position.set(0, 5.8, 2.25); g.add(arm);
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.35), new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.5 })); hb.position.set(0, 5.3, 4.2); g.add(hb);
    const lamps = ['#ff2a1a', '#ffb000', '#2aff6a'].map((c, i) => { const m = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: new THREE.Color(c), emissiveIntensity: 0 }); const s = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), m); s.position.set(0, 5.65 - i * 0.34, 4.38); g.add(s); return m; });
    g.userData.lamps = lamps; props.add(g); tl.push(g);
    // pedestrian signal
    const ps = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.4, 0.25), new THREE.MeshStandardMaterial({ color: 0x1b1c1f })); ps.position.set(0, 2.8, 0.2); g.add(ps);
    const pm = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveIntensity: 1.6 }); const pf = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.3), pm); pf.position.set(0, 2.8, 0.33); g.add(pf); g.userData.ped = pm;
  };
  tlight(CROSS_X - CROSS_HALF - 1, 8.7, 0); tlight(CROSS_X + CROSS_HALF + 1, -8.7, Math.PI);
  tlight(CROSS_X + CROSS_HALF + 1, 8.7, -Math.PI / 2); tlight(CROSS_X - CROSS_HALF - 1, -8.7, Math.PI / 2);

  // puddle on the north sidewalk just after the intersection (Alto jumps it)
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshPhysicalMaterial({ color: 0x2a3036, metalness: 0.0, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 2.0, transparent: true, opacity: 0.92 }));
  puddle.rotation.x = -Math.PI / 2; puddle.scale.set(1.5, 0.9, 1); puddle.position.set(CROSS_X + CROSS_HALF + 9, 0.155, 11.2); puddle.receiveShadow = true; W.add(puddle);

  // distant hazy hills
  const hillM = new THREE.MeshBasicMaterial({ color: 0xc9a58e, fog: true });
  for (let k = 0; k < 12; k++) { const h = new THREE.Mesh(new THREE.ConeGeometry(160 + R() * 140, 70 + R() * 60, 6), hillM); h.position.set(700 + R() * 300, 0, -600 + k * 110); W.add(h); }

  return { group: W, trees, tlights: tl, puddle, plaza, hq, towers };
}

function fixUV(geo, HQ, floorH) {
  const uv = geo.attributes.uv, nrm = geo.attributes.normal, pos = geo.attributes.position;
  geo.computeBoundingBox(); const hh = geo.boundingBox.max.y - geo.boundingBox.min.y;
  for (let i = 0; i < uv.count; i++) { const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i)); const span = ny > 0.5 ? 0 : (nx > 0.5 ? HQ.d : HQ.w); uv.setXY(i, uv.getX(i) * span / 12, uv.getY(i) * (ny > 0.5 ? 0 : hh / floorH)); }
}

// ---------------- interiors inside the HQ ----------------
export function buildInteriors(scene) {
  const G = new THREE.Group(); G.name = 'interiors'; scene.add(G);
  const wood = new THREE.MeshStandardMaterial({ map: T.woodTex(), roughness: 0.45, metalness: 0 });
  const marble = new THREE.MeshPhysicalMaterial({ map: T.marbleTex(), color: 0xbdb4a8, roughness: 0.14, clearcoat: 0.6, envMapIntensity: 0.6 });
  const carpet = new THREE.MeshStandardMaterial({ map: T.carpetTex(), roughness: 0.95 });
  const wallM = new THREE.MeshStandardMaterial({ color: 0xe9e4dc, roughness: 0.85 });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.45, metalness: 0.3 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x1d1b1a, roughness: 0.45 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a25d, metalness: 1, roughness: 0.25 });
  const frameM = new THREE.MeshStandardMaterial({ color: 0x2e3136, metalness: 0.7, roughness: 0.3 });
  const plantM = new THREE.MeshStandardMaterial({ color: 0x3f6b2a, roughness: 0.7 });

  // ===== Executive office: top floor inside HQ. Room 16 x 12, windows on +Z (avenue side) and +X (sun side) =====
  const off = new THREE.Group(); off.position.set(HQ.x, OFFICE_Y, HQ.z + 6); G.add(off);
  const RW = 16, RD = 12, RH = 4.4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), wood); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; off.add(floor);
  wood.map.repeat.set(3, 3);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(7, 5), carpet); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.01, 0.5); rug.receiveShadow = true; off.add(rug);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), new THREE.MeshStandardMaterial({ color: 0xf0ede8, roughness: 0.9 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = RH; off.add(ceil);
  // back wall (-Z) with bookshelf, side wall (-X) with door
  box(RW, RH, 0.3, wallM, 0, RH / 2, -RD / 2, off);
  box(0.3, RH, RD, wallM, -RW / 2, RH / 2, 0, off);
  const shelf = new THREE.Group(); shelf.position.set(-2, 0, -RD / 2 + 0.35); off.add(shelf);
  box(6, 3.2, 0.5, wood, 0, 1.6, 0, shelf);
  const bookCols = [0x7a2e2a, 0x2e4a6a, 0xc8b48a, 0x3c3c3c, 0x6a5a2e];
  for (let row = 0; row < 4; row++) for (let k = 0; k < 18; k++) { if ((k + row) % 5 === 0) continue; box(0.08 + (k % 3) * 0.02, 0.55, 0.32, new THREE.MeshStandardMaterial({ color: bookCols[(k * 7 + row) % 5], roughness: 0.7 }), -2.7 + k * 0.3, 0.45 + row * 0.75, 0.12, shelf, false); }
  // windows: mullions on +Z and +X walls (glass is open, view = the real city)
  for (let x = -RW / 2; x <= RW / 2; x += 2) box(0.08, RH, 0.12, frameM, x, RH / 2, RD / 2, off);
  for (let z = -RD / 2; z <= RD / 2; z += 2) box(0.12, RH, 0.08, frameM, RW / 2, RH / 2, z, off);
  box(RW, 0.15, 0.2, frameM, 0, 0.07, RD / 2, off); box(0.2, 0.15, RD, frameM, RW / 2, 0.07, 0, off);
  const winGlass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0, transparent: true, opacity: 0.08, envMapIntensity: 0.6, depthWrite: false });
  box(RW, RH, 0.02, winGlass, 0, RH / 2, RD / 2 + 0.05, off, false); box(0.02, RH, RD, winGlass, RW / 2 + 0.05, RH / 2, 0, off, false);
  // desk (facing -Z wall? boss sits behind desk facing door at -X; window behind him at +X)
  const desk = new THREE.Group(); desk.position.set(3.2, 0, 0.6); off.add(desk);
  box(1.1, 0.06, 2.8, marble, 0, 0.76, 0, desk); box(0.08, 0.73, 2.6, darkM, -0.45, 0.37, 0, desk); box(0.9, 0.73, 0.08, darkM, 0, 0.37, -1.3, desk); box(0.9, 0.73, 0.08, darkM, 0, 0.37, 1.3, desk);
  box(0.02, 0.32, 0.5, darkM, 0.15, 0.95, 0.7, desk); // monitor
  box(0.25, 0.02, 0.35, darkM, -0.15, 0.8, -0.5, desk); // folder
  box(0.06, 0.12, 0.06, brass, 0.2, 0.85, -0.9, desk); // pen holder
  // executive chair (rotates) behind desk
  const echair = new THREE.Group(); echair.position.set(4.3, 0, 0.6); off.add(echair);
  box(0.6, 0.12, 0.6, leather, 0, 0.5, 0, echair); const back = box(0.12, 0.95, 0.6, leather, 0.3, 1.0, 0, echair); box(0.06, 0.45, 0.06, frameM, 0, 0.25, 0, echair);
  for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; box(0.35, 0.04, 0.05, frameM, Math.cos(a) * 0.17, 0.04, Math.sin(a) * 0.17, echair).rotation.y = -a; }
  for (const sz of [-1, 1]) box(0.45, 0.06, 0.06, leather, 0.05, 0.72, sz * 0.3, echair);
  // guest chair in front of desk
  const gchair = new THREE.Group(); gchair.position.set(1.6, 0, 0.6); off.add(gchair);
  box(0.55, 0.1, 0.55, leather, 0, 0.47, 0, gchair); box(0.1, 0.55, 0.55, leather, -0.28, 0.8, 0, gchair);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.04, 0.44, 0.04, brass, sx * 0.24, 0.22, sz * 0.24, gchair);
  // plants & lamp
  const pot = new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.5 });
  for (const [px, pz] of [[7, -5], [-7, 5], [7, 5.2]]) { const g = new THREE.Group(); g.position.set(px, 0, pz); off.add(g); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.6, 16), pot); p.position.y = 0.3; g.add(p); for (let k = 0; k < 7; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), plantM); l.position.set(Math.sin(k) * 0.25, 0.9 + k * 0.12, Math.cos(k * 1.7) * 0.25); l.scale.set(1, 1.4, 1); l.castShadow = true; g.add(l); } }
  // coffee table & sofa near shelf
  box(1.4, 0.4, 0.8, marble, -4, 0.2, -2.5, off); box(2.6, 0.45, 0.9, leather, -4, 0.22, -4.3, off); box(2.6, 0.5, 0.2, leather, -4, 0.7, -4.7, off);
  // door on -X wall
  const door = box(0.08, 2.4, 1.2, wood, -RW / 2 + 0.18, 1.2, 3.5, off);
  // ceiling lights
  const panelM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2dc, emissiveIntensity: 1.2 });
  for (const [lx, lz] of [[-3, -1], [3, -1], [-3, 3], [3, 3]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), panelM); p.rotation.x = Math.PI / 2; p.position.set(lx, RH - 0.01, lz); off.add(p); }
  const offLight = new THREE.PointLight(0xffe7cc, 6, 14, 1.6); offLight.position.set(0, RH - 0.5, 1); off.add(offLight);

  // ===== Reception: lobby on ground floor of HQ =====
  const rec = new THREE.Group(); rec.position.set(HQ.x, RECEPTION_Y + 0.02, HQ.z + 4); G.add(rec);
  const lf = new THREE.Mesh(new THREE.PlaneGeometry(HQ.w - 1, HQ.d - 6), marble); lf.rotation.x = -Math.PI / 2; lf.receiveShadow = true; rec.add(lf);
  marble.map.repeat.set(4, 4);
  box(HQ.w - 1, 9, 0.3, wallM, 0, 4.5, -HQ.d / 2 + 4, rec);
  // feature wall with logo
  const fw = box(12, 6, 0.2, wood, 0, 3, -HQ.d / 2 + 4.25, rec);
  const lg = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.3), new THREE.MeshStandardMaterial({ map: T.textTexture('NOVARA GROUP', { w: 1400, h: 300, font: '800 170px Inter', color: '#e8c98a' }), transparent: true, metalness: 0.8, roughness: 0.3, emissive: 0x6a5020, emissiveIntensity: 0.6, emissiveMap: T.textTexture('NOVARA GROUP', { w: 1400, h: 300, font: '800 170px Inter', color: '#ffffff' }) }));
  lg.position.set(0, 4.2, -HQ.d / 2 + 4.4); rec.add(lg);
  // reception desk (curved via cylinder segment)
  const dg = new THREE.CylinderGeometry(3.2, 3.2, 1.1, 40, 1, true, -Math.PI * 0.35, Math.PI * 0.7);
  const rd = new THREE.Mesh(dg, new THREE.MeshPhysicalMaterial({ color: 0xd8d0c2, roughness: 0.3, clearcoat: 0.5 })); rd.position.set(0, 0.55, -4.5); rd.castShadow = rd.receiveShadow = true; rec.add(rd);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.35, 0.06, 40, 1, false, -Math.PI * 0.35, Math.PI * 0.7), marble); top.position.set(0, 1.12, -4.5); rec.add(top);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.04, 40, 1, false, -Math.PI * 0.35, Math.PI * 0.7), wood); inner.position.set(0, 0.78, -4.5); rec.add(inner);
  const glowStrip = new THREE.Mesh(new THREE.CylinderGeometry(3.21, 3.21, 0.03, 40, 1, true, -Math.PI * 0.35, Math.PI * 0.7), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 2.0 })); glowStrip.position.set(0, 0.1, -4.5); rec.add(glowStrip);
  box(0.5, 0.35, 0.03, darkM, -0.6, 1.33, -2.2, rec).rotation.y = 0.3;
  // lounge chairs, plants, pendant lights
  for (const px of [-9, 9]) { box(1.8, 0.45, 0.8, leather, px, 0.23, 3, rec); box(1.8, 0.5, 0.2, leather, px, 0.7, 3.4, rec); }
  for (const [px, pz] of [[-13, -6], [13, -6], [-13, 6], [13, 6]]) { const g = new THREE.Group(); g.position.set(px, 0, pz); rec.add(g); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.9, 16), pot); p.position.y = 0.45; g.add(p); for (let k = 0; k < 9; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), plantM); l.position.set(Math.sin(k) * 0.35, 1.3 + k * 0.18, Math.cos(k * 1.7) * 0.35); l.scale.set(1, 1.4, 1); l.castShadow = true; g.add(l); } }
  for (let k = -2; k <= 2; k++) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe2b8, emissiveIntensity: 2.2 })); pl.position.set(k * 2.2, 6.5, -4.5); rec.add(pl); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.5), frameM); c.position.set(k * 2.2, 7.8, -4.5); rec.add(c); }
  const recLight = new THREE.PointLight(0xffe1c0, 5, 22, 1.5); recLight.position.set(0, 6, -2); rec.add(recLight);
  // lobby ceiling
  const lc = new THREE.Mesh(new THREE.PlaneGeometry(HQ.w - 1, HQ.d - 6), new THREE.MeshStandardMaterial({ color: 0xcfc8bd, roughness: 0.9 })); lc.rotation.x = Math.PI / 2; lc.position.y = 8.9; rec.add(lc);

  return { group: G, office: off, echair, gchair, desk, reception: rec, door, offLight, recLight, RW, RD };
}
