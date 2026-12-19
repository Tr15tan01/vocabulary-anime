// Procedural stylised cars (clean, glossy, like the reference) + the detailed Ferrari GLB
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { makeRealCar, TYPES as REAL } from './carsReal.js';

const paintCache = new Map();
export function paint(hex) {
  if (paintCache.has(hex)) return paintCache.get(hex);
  const m = new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.25 });
  paintCache.set(hex, m); return m;
}
const M = {
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0b0d12, metalness: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.0, envMapIntensity: 1.6 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.85 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 1, roughness: 0.22 }),
  black: new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.55, metalness: 0.2 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xe0e4ea, metalness: 1, roughness: 0.12 }),
  plate: new THREE.MeshStandardMaterial({ color: 0xf2f2ea, roughness: 0.4 }),
  head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 1.2, roughness: 0.1 }),
};
function tailMat() { return new THREE.MeshStandardMaterial({ color: 0x7a0508, emissive: 0xff1010, emissiveIntensity: 0.6, roughness: 0.2 }); }

const SPEC = {
  sedan: { L: 4.6, W: 1.85, belt: 1.0, roof: 1.43, prof: 'sedan', wb: [1.42, -1.38], r: 0.35 },
  taxi: { L: 4.6, W: 1.85, belt: 1.0, roof: 1.43, prof: 'sedan', wb: [1.42, -1.38], r: 0.35 },
  hatch: { L: 4.05, W: 1.78, belt: 1.0, roof: 1.5, prof: 'hatch', wb: [1.25, -1.2], r: 0.33 },
  suv: { L: 4.8, W: 1.95, belt: 1.18, roof: 1.78, prof: 'suv', wb: [1.5, -1.45], r: 0.4 },
  bus: { L: 11.5, W: 2.55, belt: 1.25, roof: 3.1, prof: 'bus', wb: [3.9, -3.4], r: 0.5 },
};

function lowerShape(s) {
  const h = s.L / 2, [wf, wr] = s.wb, r = s.r + 0.06, by = 0.3, bl = s.belt;
  const sh = new THREE.Shape();
  if (s.prof === 'bus') {
    sh.moveTo(-h, by); sh.lineTo(-h, bl); sh.lineTo(h, bl); sh.lineTo(h, by);
  } else {
    const noseY = s.prof === 'suv' ? 0.95 : 0.72;
    sh.moveTo(-h + 0.02, by + 0.05);
    sh.lineTo(-h - 0.04, 0.62);
    sh.quadraticCurveTo(-h, bl - 0.02, -h + 0.18, bl);
    sh.lineTo(h - 0.55, bl - 0.03);
    sh.quadraticCurveTo(h - 0.05, bl - 0.1, h + 0.02, noseY);
    sh.lineTo(h, by + 0.06);
  }
  sh.lineTo(wf + r, by);
  sh.absarc(wf, by + 0.02, r, 0, Math.PI, false);
  sh.lineTo(wr + r, by);
  sh.absarc(wr, by + 0.02, r, 0, Math.PI, false);
  sh.lineTo(-h + 0.02, by + 0.05);
  return sh;
}
function cabinShape(s, inset = 0) {
  const h = s.L / 2, b = s.belt - 0.04, t = s.roof - inset;
  const sh = new THREE.Shape();
  if (s.prof === 'sedan') { sh.moveTo(-h + 0.95, b); sh.lineTo(-h + 1.75, t); sh.lineTo(h - 1.75, t); sh.lineTo(h - 1.05, b); }
  else if (s.prof === 'hatch') { sh.moveTo(-h + 0.15, b); sh.lineTo(-h + 0.45, t); sh.lineTo(h - 1.55, t); sh.lineTo(h - 0.85, b); }
  else if (s.prof === 'suv') { sh.moveTo(-h + 0.12, b); sh.lineTo(-h + 0.3, t); sh.lineTo(h - 1.55, t); sh.lineTo(h - 0.95, b); }
  else { sh.moveTo(-h + 0.05, b); sh.lineTo(-h + 0.05, t); sh.lineTo(h - 0.05, t); sh.lineTo(h - 0.05, b); }
  sh.closePath(); return sh;
}
function extrude(shape, width, bevel = 0.06, seg = 3) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel * 1.3, bevelSegments: seg, curveSegments: 14 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2); // shape x -> world z (forward), extrude -> world x
  g.computeVertexNormals();
  return g;
}

const geoCache = new Map();
function geos(type) {
  if (geoCache.has(type)) return geoCache.get(type);
  const s = SPEC[type];
  const g = {
    lower: extrude(lowerShape(s), s.W, type === 'bus' ? 0.08 : 0.1, 4),
    cabin: extrude(cabinShape(s), s.W - 0.16, 0.05, 2),
    roof: extrude(cabinShape(s, 0), s.W - 0.1, 0.04, 2),
    tire: new THREE.CylinderGeometry(s.r, s.r, 0.26, 28).rotateZ(Math.PI / 2),
    rim: new THREE.CylinderGeometry(s.r * 0.62, s.r * 0.62, 0.28, 24).rotateZ(Math.PI / 2),
    spoke: new THREE.BoxGeometry(0.03, s.r * 1.1, 0.07),
  };
  geoCache.set(type, g); return g;
}

export function makeCar(type, color, opts = {}) {
  if (REAL[type]) {
    const car = makeRealCar(type, color, opts), s = REAL[type];
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(s.W * 1.12, s.L * 1.06), shadowMat()); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.015; car.add(sh);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(s.W * 1.6, 2.6), glowMat()); glow.rotation.x = -Math.PI / 2; glow.position.set(0, 0.02, -s.L / 2 - 1.1); car.add(glow); car.userData.glow = glow;
    setBrake(car, 0); return car;
  }
  const s = SPEC[type], G = geos(type);
  const car = new THREE.Group(); car.userData.type = type; car.userData.spec = s;
  const body = new THREE.Group(); car.add(body); car.userData.body = body;
  const pm = paint(color);
  const lower = new THREE.Mesh(G.lower, pm); body.add(lower);
  // cabin glass
  const cab = new THREE.Mesh(G.cabin, M.glass); body.add(cab);
  // roof slab (paint) - clip top part via scale trick: thin box following roof line
  const h = s.L / 2;
  let roofLen, roofZ;
  if (s.prof === 'sedan') { roofLen = s.L - 3.5; roofZ = 0; }
  else if (s.prof === 'hatch') { roofLen = s.L - 2.0 - 0.2; roofZ = -0.55; }
  else if (s.prof === 'suv') { roofLen = s.L - 1.85 - 0.2; roofZ = -0.62; }
  else { roofLen = s.L - 0.1; roofZ = 0; }
  const roof = new THREE.Mesh(new RoundedBox(s.W - 0.1, 0.07, roofLen + 0.06), pm); roof.position.set(0, s.roof + 0.02, roofZ); body.add(roof);
  // pillars (B pillar)
  if (type !== 'bus') {
    const bp = new THREE.Mesh(new THREE.BoxGeometry(s.W - 0.12, s.roof - s.belt, 0.12), pm);
    bp.position.set(0, (s.roof + s.belt) / 2, s.prof === 'sedan' ? 0.05 : -0.1); body.add(bp);
  } else {
    for (let z = -h + 1.2; z < h - 0.5; z += 1.35) { const p = new THREE.Mesh(new THREE.BoxGeometry(s.W - 0.1, s.roof - s.belt, 0.1), pm); p.position.set(0, (s.roof + s.belt) / 2, z); body.add(p); }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(s.W + 0.01, 0.25, s.L - 0.3), paint(0xf2f2f2)); stripe.position.y = 0.75; body.add(stripe);
  }
  // lights
  const tm = tailMat(); car.userData.tail = tm;
  const bv = type === 'bus' ? 0.08 : 0.1;                 // extrude bevel grows the outline
  const noseY = type === 'bus' ? 0.95 : (s.prof === 'suv' ? 0.95 : 0.72);
  const lw = s.W * 0.27, fz = h + bv + 0.005, rz = -h - bv - 0.01;
  const hy = type === 'bus' ? 0.75 : noseY - 0.1, ty = type === 'bus' ? 0.9 : s.belt - 0.2;
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.1, 0.05), M.head); hl.position.set(sx * (s.W / 2 - lw / 2 - 0.1), hy, fz); body.add(hl);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0xffa31a, emissive: 0xff8a00, emissiveIntensity: 0.25 })); ind.position.set(sx * (s.W / 2 - 0.12), hy - 0.09, fz - 0.01); body.add(ind);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.13, 0.05), tm); tl.position.set(sx * (s.W / 2 - lw / 2 - 0.08), ty, rz); body.add(tl);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.22), pm); mir.position.set(sx * (s.W / 2 + 0.06), s.belt + 0.05, h - (s.prof === 'sedan' ? 1.15 : 1.0)); if (type !== 'bus') body.add(mir);
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(s.W * 0.4, 0.17, 0.05), M.black); grille.position.set(0, hy - 0.2, fz); body.add(grille);
  const gch = new THREE.Mesh(new THREE.BoxGeometry(s.W * 0.4, 0.025, 0.06), M.chrome); gch.position.set(0, hy - 0.115, fz); body.add(gch);
  const intake = new THREE.Mesh(new THREE.BoxGeometry(s.W * 0.62, 0.1, 0.05), M.black); intake.position.set(0, 0.42, fz - 0.02); body.add(intake);
  for (const [z, sgn] of [[fz + 0.01, 1], [rz - 0.01, -1]]) {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.02), M.plate); pl.position.set(0, sgn > 0 ? 0.56 : ty - 0.25, z); body.add(pl);
  }
  if (type === 'taxi') {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.32), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c0, emissiveIntensity: 0.6 }));
    sign.position.set(0, s.roof + 0.17, 0); body.add(sign);
  }
  // wheels
  car.userData.wheels = [];
  for (const wz of s.wb) for (const sx of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(sx * (s.W / 2 - 0.14), s.r, wz);
    w.add(new THREE.Mesh(G.tire, M.tire));
    const rim = new THREE.Mesh(G.rim, M.rim); rim.position.x = sx * 0.01; w.add(rim);
    for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(G.spoke, M.chrome); sp.position.x = sx * 0.15; sp.rotation.x = k * Math.PI * 2 / 5; w.add(sp); }
    car.add(w); car.userData.wheels.push(w);
  }
  // fake soft contact shadow
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(s.W * 1.15, s.L * 1.08), shadowMat()); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.015; car.add(sh);
  // brake glow on road
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(s.W * 1.6, 2.6), glowMat()); glow.rotation.x = -Math.PI / 2; glow.position.set(0, 0.02, -h - 1.1); car.add(glow); car.userData.glow = glow;
  car.traverse(n => { if (n.isMesh && n !== sh && n !== glow) { n.castShadow = true; n.receiveShadow = true; } });
  setBrake(car, 0);
  return car;
}

class RoundedBox extends THREE.BoxGeometry { }

let _sm, _gm;
function radial(inner, outer, a0, a1) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return t;
}
function shadowMat() { return _sm || (_sm = new THREE.MeshBasicMaterial({ map: radial('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false })); }
function glowMat() { const m = new THREE.MeshBasicMaterial({ map: radial('rgba(255,30,20,0.9)', 'rgba(255,0,0,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); return m; }

export function setBrake(car, b) {
  const t = car.userData.tail; if (t) t.emissiveIntensity = 0.5 + b * 5.5;
  if (car.userData.glow) car.userData.glow.material.opacity = b * 0.8;
}
export function spinWheels(car, dist) {
  const r = car.userData.spec ? car.userData.spec.r : 0.35;
  for (const w of car.userData.wheels || []) w.rotation.x = dist / r;
}

// ---------------- Ferrari (three.js example asset) ----------------
export async function loadFerrari(color = 0xc10d0d) {
  const dl = new DRACOLoader(); dl.setDecoderPath('/node_modules/three/examples/jsm/libs/draco/gltf/');
  const g = await new GLTFLoader().setDRACOLoader(dl).loadAsync('/assets/models/ferrari.glb');
  const car = g.scene.children[0];
  const body = new THREE.MeshPhysicalMaterial({ color, metalness: 1.0, roughness: 0.45, clearcoat: 1.0, clearcoatRoughness: 0.03 });
  const details = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1.0, roughness: 0.25 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x111418, metalness: 0.25, roughness: 0, transmission: 0, clearcoat: 1 });
  car.getObjectByName('body').material = body;
  for (const n of ['rim_fl', 'rim_fr', 'rim_rr', 'rim_rl', 'trim']) { const o = car.getObjectByName(n); if (o) o.material = details; }
  car.getObjectByName('glass').material = glass;
  const wheels = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].map(n => car.getObjectByName(n)).filter(Boolean);
  car.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  const grp = new THREE.Group(); grp.add(car);
  // tail lights + glow for braking
  const tm = tailMat(); grp.userData.tail = tm;
  for (const sx of [-1, 1]) { const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.05), tm); tl.position.set(sx * 0.6, 0.78, -2.28); grp.add(tl); }
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.6), glowMat()); glow.rotation.x = -Math.PI / 2; glow.position.set(0, 0.02, -3.4); grp.add(glow); grp.userData.glow = glow;
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 5.0), shadowMat()); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.015; grp.add(sh);
  grp.userData.wheels = wheels; grp.userData.spec = { r: 0.33 };
  grp.userData.isFerrari = true;
  return grp;
}
export function spinFerrari(car, dist) { for (const w of car.userData.wheels) w.rotation.x = dist / 0.33; }
