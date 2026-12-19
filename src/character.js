// Rocketbox character: FBX + own PBR materials + deterministic animation layers + face (blink, lipsync, expressions)
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { styFace, styBones } from './stylize.js';

const texLoader = new THREE.TextureLoader();
const texCache = new Map();
function tex(url, srgb = true) {
  if (texCache.has(url)) return texCache.get(url);
  const p = texLoader.loadAsync(url).then(t => {
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4; t.flipY = true;
    return t;
  }).catch(() => { const d = new THREE.DataTexture(new Uint8Array(srgb ? [0, 0, 0, 0] : [128, 128, 255, 255]), 1, 1); d.needsUpdate = true; return d; });
  texCache.set(url, p); return p;
}

const noTexManager = new THREE.LoadingManager();
noTexManager.setURLModifier(u => /\.(tga|png|jpg)$/i.test(u) && !u.startsWith('data:') ? 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==' : u);
const clipCache = new Map();
export async function loadClip(name) {
  if (clipCache.has(name)) return clipCache.get(name);
  const p = new FBXLoader().loadAsync('/assets/rb/anim/' + name + '.fbx').then(o => {
    const c = o.animations[0]; c.name = name;
    // drop root (Bip01) horizontal translation in locomotion; keep pelvis motion
    return c;
  });
  clipCache.set(name, p); return p;
}

// texture prefixes per avatar folder
export const AV = {
  Male_Adult_10: 'm024', Business_Male_03: 'm020', Business_Female_01: 'f018',
};

export class Character {
  constructor() { this.root = new THREE.Group(); this.layers = []; this.morph = null; }

  static async create(name, { facial = false, prefix, bodyTex, headTex, hairTex, tint, sty = false } = {}) {
    const ch = new Character(); ch.name = name;
    const dir = '/assets/rb/' + name + '/';
    const files = await (await fetch(dir)).text().catch(() => '');
    if (!prefix) { const m = files.match(/([mf]\d{3})_body_color/); prefix = m ? m[1] : 'm000'; }
    if (sty && !bodyTex) bodyTex = prefix + '_body_color_sty.jpg';
    const o = await new FBXLoader(noTexManager).loadAsync(dir + name + (facial ? '_facial' : '') + '.fbx');
    o.scale.setScalar(0.01);
    ch.model = o; ch.root.add(o);
    const [hc, hn, bc, bn, op] = await Promise.all([
      tex(dir + (headTex || prefix + '_head_color.jpg')), tex(dir + prefix + '_head_normal.jpg', false),
      tex(dir + (bodyTex || prefix + '_body_color.jpg')), tex(dir + prefix + '_body_normal.jpg', false),
      tex(dir + (hairTex || prefix + '_opacity_color.png')),
    ]);
    const skin = new THREE.MeshPhysicalMaterial({ map: hc, normalMap: hn, roughness: 0.52, metalness: 0, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xff9a80) , normalScale: new THREE.Vector2(0.8, 0.8)});
    const body = new THREE.MeshStandardMaterial({ map: bc, normalMap: bn, roughness: 0.78, metalness: 0 });
    if (tint) body.color.set(tint);
    const hair = new THREE.MeshStandardMaterial({ map: op, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.6, metalness: 0 });
    o.traverse(n => {
      if (n.isBone) { ch.bones = ch.bones || {}; ch.bones[n.name] = n; }
      if (n.isMesh) {
        n.castShadow = true; n.receiveShadow = true; n.frustumCulled = false;
        const ms = Array.isArray(n.material) ? n.material : [n.material];
        const nm = ms.map(m => /head/i.test(m.name) ? skin : /opacity/i.test(m.name) ? hair : body);
        n.material = Array.isArray(n.material) ? nm : nm[0];
        if (n.morphTargetDictionary) {
          ch.morph = n; ch.mIdx = {};
          for (const [k, i] of Object.entries(n.morphTargetDictionary)) {
            const s = k.split('.').pop(); // AK_09_EyeBlinkLeft / AA_VI_10_aa
            const parts = s.split('_');
            const key = parts[0] === 'AA' ? 'VI_' + parts.slice(3).join('_') : parts.slice(2).join('_');
            ch.mIdx[key] = i;
          }
        }
      }
    });
    ch.mats = { skin, body, hair };
    ch.mixer = new THREE.AnimationMixer(o);
    ch.actions = new Map();
    return ch;
  }

  action(clip) {
    let a = this.actions.get(clip.name);
    if (!a) { a = this.mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); this.actions.set(clip.name, a); }
    return a;
  }

  // layers: [{clip, time, weight}] — absolute deterministic pose
  pose(layers) {
    for (const a of this.actions.values()) { a.setEffectiveWeight(0); }
    // normalise upper-body (|U), lower-body (|L) and full-body layers separately so masked layers never leak bind pose
    let F = 0, U = 0, Lw = 0;
    for (const l of layers) { const n = l.clip.name; if (n.endsWith('|U')) U += l.weight; else if (n.endsWith('|L')) Lw += l.weight; else F += l.weight; }
    const totU = F + U, totL = F + Lw, totF = (U || Lw) ? Math.max(1e-6, (totU + totL) / 2) : F;
    for (const l of layers) {
      const a = this.action(l.clip);
      a.enabled = true; a.time = ((l.time % l.clip.duration) + l.clip.duration) % l.clip.duration;
      if (l.clamp) a.time = Math.min(Math.max(l.time, 0), l.clip.duration - 0.001);
      const n = l.clip.name; const tt = n.endsWith('|U') ? totU : n.endsWith('|L') ? totL : totF;
      a.setEffectiveWeight(l.weight / (tt || 1));
    }
    this.mixer.update(0);
    styBones(this);
  }

  setMorph(key, v) { if (!this.morph) return; const i = this.mIdx[key]; if (i !== undefined) this.morph.morphTargetInfluences[i] = v; }
  clearMorphs() { if (this.morph) this.morph.morphTargetInfluences.fill(0); }

  // procedural face + secondary motion, after pose()
  faceAnim(t, f = {}) {
    if (this.sty) { styFace(this, t, f); return; }
    if (!this.morph) return;
    this.clearMorphs();
    // blinks: pseudo-random intervals 1.6-4.2s, 0.15s long
    const seed = this.seed || 1.7;
    let blink = 0;
    const per = 3.1;
    const k = Math.floor((t + seed) / per);
    const jitter = (Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453) % 1;
    const bt = (t + seed) - k * per - Math.abs(jitter) * 1.4;
    if (bt > 0 && bt < 0.16) blink = Math.sin(bt / 0.16 * Math.PI);
    if (f.blink !== undefined) blink = Math.max(blink, f.blink);
    const wide = f.wide || 0;
    this.setMorph('EyeBlinkLeft', Math.min(1, blink + (f.squint || 0) * 0.35));
    this.setMorph('EyeBlinkRight', Math.min(1, blink + (f.squint || 0) * 0.35));
    this.setMorph('EyeWideLeft', wide * (1 - blink)); this.setMorph('EyeWideRight', wide * (1 - blink));
    const smile = f.smile || 0;
    this.setMorph('MouthSmileLeft', smile); this.setMorph('MouthSmileRight', smile);
    this.setMorph('CheekSquintLeft', smile * 0.5); this.setMorph('CheekSquintRight', smile * 0.5);
    this.setMorph('BrowInnerUp', f.brows || 0);
    this.setMorph('BrowOuterUpLeft', (f.browsOut || 0)); this.setMorph('BrowOuterUpRight', (f.browsOut || 0));
    this.setMorph('BrowDownLeft', f.frown || 0); this.setMorph('BrowDownRight', f.frown || 0);
    this.setMorph('MouthFrownLeft', f.sad || 0); this.setMorph('MouthFrownRight', f.sad || 0);
    if (f.jaw) this.setMorph('JawOpen', f.jaw);
    // look direction
    if (f.lookX) { const x = f.lookX; this.setMorph(x > 0 ? 'EyeLookOutLeft' : 'EyeLookInLeft', Math.abs(x)); this.setMorph(x > 0 ? 'EyeLookInRight' : 'EyeLookOutRight', Math.abs(x)); }
    if (f.lookY) { const y = f.lookY; const kk = y > 0 ? 'Up' : 'Down'; this.setMorph('EyeLook' + kk + 'Left', Math.abs(y)); this.setMorph('EyeLook' + kk + 'Right', Math.abs(y)); }
    // lipsync: visemes {aa, O, E, U, PP...} weights
    if (f.vis) for (const [kk, v] of Object.entries(f.vis)) this.setMorph('VI_' + kk, v);
  }

  // additive procedural bone offsets (look-at / breathing emphasis), call after pose()
  bonesAdd(t, o = {}) {
    const B = this.bones; if (!B) return;
    const br = Math.sin(t * 2 * Math.PI / (o.breathPeriod || 3.6)) * (o.breath ?? 1);
    if (B.Bip01_Spine2) B.Bip01_Spine2.rotation.z += br * 0.012;
    if (B.Bip01_L_Clavicle) B.Bip01_L_Clavicle.rotation.x += br * 0.01;
    if (B.Bip01_R_Clavicle) B.Bip01_R_Clavicle.rotation.x -= br * 0.01;
    if (o.headYaw || o.headPitch || o.headRoll) {
      const h = B.Bip01_Head, n = B.Bip01_Neck;
      // Biped local axes: x = twist(roll-ish), y = yaw? determined empirically
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((o.headYaw || 0) * 0.6, (o.headRoll || 0), (o.headPitch || 0) * 0.6, 'XYZ'));
      const q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler((o.headYaw || 0) * 0.4, (o.headRoll || 0) * 0.3, (o.headPitch || 0) * 0.4, 'XYZ'));
      h.quaternion.multiply(q); n.quaternion.multiply(q2);
    }
    if (o.bones) for (const [name, e] of Object.entries(o.bones)) {
      const b = B[name]; if (!b) continue;
      b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(e[0] || 0, e[1] || 0, e[2] || 0, 'XYZ')));
    }
  }
}

// measure ground speed of an in-place locomotion clip (m/s) from foot motion
export function measureSpeed(ch, clip) {
  const N = 48, foot = ch.bones.Bip01_L_Foot, pel = ch.bones.Bip01_Pelvis;
  const v = new THREE.Vector3(), pts = [];
  for (let i = 0; i < N; i++) {
    ch.pose([{ clip, time: clip.duration * i / N, weight: 1 }]);
    ch.root.updateMatrixWorld(true);
    foot.getWorldPosition(v); const z = v.z, y = v.y;
    pts.push({ z, y });
  }
  const minY = Math.min(...pts.map(p => p.y));
  let sum = 0, cnt = 0;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % N];
    if (a.y < minY + 0.03 && b.y < minY + 0.03) { sum += Math.abs(b.z - a.z) / (clip.duration / N); cnt++; }
  }
  return cnt ? sum / cnt : 1.3;
}
