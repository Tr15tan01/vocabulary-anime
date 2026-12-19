// Portrait bench for Alto's head (hair / face / hood iteration): ?az=0.25&el=0.05&dist=1.1&w=864&h=1152&clip=m_idle_breathe_01&t=0.6
import * as THREE from 'three';
import { buildEnv } from './world.js';
import { Character, loadClip } from './character.js';
import { Post } from './post.js';
import { stylize, PIX_HOOD } from './stylize.js';

const q = new URLSearchParams(location.search);
const W = +(q.get('w') || 864), H = +(q.get('h') || 1152);
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.environment = buildEnv(renderer); scene.environmentIntensity = 0.42;
{ // soft warm city backdrop
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#6f8a5c'); gr.addColorStop(0.45, '#b49a86'); gr.addColorStop(0.75, '#9a948c'); gr.addColorStop(1, '#7d7a74');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
const camera = new THREE.PerspectiveCamera(+(q.get('fov') || 24), W / H, 0.05, 100);
const sun = new THREE.DirectionalLight(0xfff1dc, 3.2); sun.castShadow = q.get("sh") !== "0"; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
const sc = sun.shadow.camera; sc.left = sc.bottom = -0.6; sc.right = sc.top = 0.6; sc.near = 0.1; sc.far = 10;
scene.add(sun, sun.target); scene.add(new THREE.HemisphereLight(0xb8d4f4, 0x6a6258, 0.3));

if (q.get('hood')) { const [side, top, r, bot, cy, cz, sx, sy, sz] = q.get('hood').split(':').map(Number); Object.assign(PIX_HOOD, { side, top, r, bot, c: [0, cy, cz], s: [sx || 1, sy || 1, sz || 1] }); }
globalThis.HAIRSKIP = q.get('skip') || '';
const BOSSQ = q.get('who') === 'boss';
const alto = await Character.create(BOSSQ ? 'Business_Male_03' : 'Male_Adult_10', { facial: true, sty: true });
if (BOSSQ) stylize(alto, { hair: 'boss', bossHead: true, lid: +(q.get('lid') || 0.45), smile: 0.2 });
else stylize(alto, { hair: 'alto', pixar: true, toyFace: q.get('toy') === '1', lid: +(q.get('lid') || 0.42), smirk: 0.5, smile: 0.25, browW: 11 });
scene.add(alto.root);
const clip = await loadClip(q.get('clip') || 'm_idle_breathe_01');
alto.pose([{ clip, time: +(q.get('t') || 0.6), weight: 1 }]);
alto.faceAnim(1.0, { lookX: +(q.get('lx') || 0), lookY: +(q.get('ly') || 0) });
alto.root.updateMatrixWorld(true);

if (q.get('nodecal')) alto.sty.face.visible = false;
if (q.get('wind')) { const [x, y, z] = q.get('wind').split(':').map(Number); for (const m of alto.sty.head.userData.hairMats || []) { m.userData.wind.value.set(x, y, z); m.userData.time.value = +(q.get('wt') || 0.3); } }
if (q.get('hide')) { const re = new RegExp(q.get('hide')); alto.sty.head.traverse(o => { if (o.isMesh && re.test(o.material.type + (o.material.side === 1 ? 'Back' : ''))) o.visible = false; }); }
const head = alto.sty.head; const hp = new THREE.Vector3(); head.getWorldPosition(hp);
const hq = new THREE.Quaternion(); head.getWorldQuaternion(hq);
const az = +(q.get('az') || 0.25), el = +(q.get('el') || 0.05), dist = +(q.get('dist') || 1.25);
const yaw = alto.root.rotation.y;
const fwd = new THREE.Vector3(Math.sin(yaw + az) * Math.cos(el), Math.sin(el), Math.cos(yaw + az) * Math.cos(el));
const tgt = hp.clone().add(new THREE.Vector3(0, +(q.get('dy') || -0.06), 0));
camera.position.copy(tgt).addScaledVector(fwd, dist); camera.lookAt(tgt);
// key light: warm sun from above, front, the character's right (image left)
const sd = new THREE.Vector3(-0.55, 0.75, 0.55); sun.position.copy(hp).addScaledVector(sd.normalize(), 3); sun.target.position.copy(hp);
const post = new Post(renderer, W, H); post.params.focus = dist; post.params.aperture = 0; post.params.mblur = 0; post.params.vignette = 0.18;
post.render(scene, camera, { reset: true });
window.READY = true;
