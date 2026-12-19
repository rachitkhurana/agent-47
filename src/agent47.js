import * as T from 'three';
import { makeStage, loadBird, look } from './stage.js';
import { makeRig } from './rig.js';
import { Life } from './life.js';
import { Voice } from './voice.js';
import { connect } from './senses.js';
import { makeReach } from './reach.js';
import { SONGS } from './voice.js';
import { makeViewfinder } from './viewfinder.js';

const stage = makeStage(document.querySelector('#c')), { scene, camera, renderer, controls } = stage;
const told = document.querySelector('#status'), { bird } = await loadBird(scene, undefined, (k) => (told.textContent = k < 1 ? `Waking her up ${Math.round(k * 100)}%` : 'Waking her up')), life = new Life(makeRig(bird));
scene.add(await perch());
look(stage, 'body');
const voice = life.voice = new Voice(), status = document.querySelector('#status'), say = (t) => (status.textContent = t);
// You sit where the viewer is; the webcam says how far off centre.
const eye = new T.Vector3(), tmp = new T.Vector3();
const facing = (v) => T.MathUtils.clamp(((Math.atan2(v.x, v.z) / T.MathUtils.DEG2RAD - (life.turn || 0) + 540) % 360) - 180, -85, 85);
const aim = (v) => ({ yaw: facing(v), pitch: T.MathUtils.clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)) / T.MathUtils.DEG2RAD, -20, 40) });
const where = (f) => {
  if (f === sight?.hands.spot && reach.feel.tip) return aim(tmp.copy(reach.feel.tip).sub(bird.getObjectByName('head').getWorldPosition(eye)));   // your hand is really there, so she looks right at it
  bird.getObjectByName('head').getWorldPosition(eye); const d = camera.position.distanceTo(eye), k = 1.5 * d;
  tmp.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar((0.5 - f.x) * k).add(camera.position); tmp.addScaledVector(camera.up, (0.45 - f.y) * k * 0.7).sub(eye);
  return { yaw: facing(tmp), pitch: T.MathUtils.clamp(-Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)) / T.MathUtils.DEG2RAD, -20, 25) };
};
const reach = await makeReach(stage, life, bird);
const { sight, hearing } = connect(life, voice, where, say);
sight.onHands = (list, asp, at) => reach.feed(list, asp, performance.now(), at);
reach.onState = (s, was) => { if (s === 'near' && !was) { life.attention = 1; say('Your hand is near her'); } else if (s) say({ nibble: 'She is nibbling your finger', scritch: 'She loves this', stroke: 'She feels your hand', near: 'Your hand is near her', foot: 'She put her foot on your finger', ride: 'She is on your finger', fly: 'Back to her perch', peek: 'She is peeking at you', away: 'She left with you' }[s]); else { life.attention = 0.75; say('She can see you'); } };
reach.feet.onBack = () => { say('She came back'); life.later = 'ruffle'; life.do('chirp', SONGS.hello()); life.nextAct = life.t + 0.2; };
reach.onStroke = () => !voice.busy && life.do('chirp', SONGS.murmur());
window.agent47 = { reach, life, look: (v) => look(stage, v), stage, voice, sight, hearing, where };

const $ = (s) => document.querySelector(s);
$('#do').onclick = (e) => { const n = e.target.dataset.do; if (n) { e.target.blur(); n === 'nap' && life.act?.name === 'nap' ? life.wake() : life.do(n); } };
$('#mood').onclick = (e) => { const m = e.target.dataset.mood; if (m) life.setMood(m); };
life.onMood = (m) => { for (const b of $('#mood').children) b.setAttribute('aria-pressed', b.dataset.mood === m); };
$('#view').onclick = (e) => { const v = e.target.dataset.view; if (v) look(stage, v); };
const finder = makeViewfinder(sight, reach);
const senses = { camera: sight, mic: hearing, sound: voice }, why = { NotAllowedError: 'was blocked. Allow it in the address bar, then try again', NotFoundError: 'was not found', NotReadableError: 'is in use by another app' };
$('#senses').onclick = async (e) => {
  const b = e.target, n = b.dataset.sense; if (!n || b.disabled) return; const on = b.getAttribute('aria-pressed') === 'true', label = b.textContent;
  if (on) { senses[n].stop(); b.setAttribute('aria-pressed', false); if (n === 'camera') { finder.close(); life.release(); life.mimic = 0; } return say(n === 'sound' ? 'Sound off' : `${label} off`); }
  b.disabled = true; say(n === 'camera' ? 'Starting camera. The video stays on this device' : '');
  try { await senses[n].start(); b.setAttribute('aria-pressed', true); if (n === 'camera') finder.open(); say({ camera: 'She is looking for you', mic: 'She can hear you', sound: 'Sound on' }[n]); if (n === 'sound') life.do('chirp'); }
  catch (err) { senses[n].stop(); say(`${label} ${why[err.name] || 'could not start'}`); console.warn(err); }
  b.disabled = false;
};
if (new URLSearchParams(location.search).has('mind')) (await import('./mind-panel.js')).openMind(life);
for (const h of Object.values(reach.hands)) h.g.visible = true; renderer.render(scene, camera); for (const h of Object.values(reach.hands)) h.g.visible = false;   // prepares the hands now, so she never stutters when yours appears
document.body.classList.add('ready'); say('');

let last = performance.now();
renderer.setAnimationLoop((now) => { const dt = Math.min(0.1, (now - last) / 1000); last = now; life.update(dt); controls.update(); reach.update(dt, performance.now()); sight.hands.touching = reach.feel.near < 0.03; renderer.render(scene, camera); });

// A worn natural branch, drawn rather than photographed.
async function perch() {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#8d755c'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { const y = Math.random() * H, l = 60 + Math.random() * 420, d = Math.random(); g.strokeStyle = d < 0.5 ? `rgba(58,42,30,${0.05 + Math.random() * 0.16})` : `rgba(205,184,156,${0.04 + Math.random() * 0.12})`; g.lineWidth = 0.6 + Math.random() * 1.8; g.beginPath(); const x = Math.random() * W; g.moveTo(x, y); g.bezierCurveTo(x + l / 3, y + Math.random() * 8 - 4, x + l / 1.5, y + Math.random() * 8 - 4, x + l, y + Math.random() * 6 - 3); g.stroke(); }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 16; map.rotation = Math.PI / 2; map.repeat.set(1, 2);
  const geo = new T.CylinderGeometry(0.008, 0.008, 0.6, 72, 160), p = geo.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), far = Math.min(1, Math.abs(v.y) / 0.05), r = 1 + 0.02 * Math.sin(a * 3 + v.y * 60) + far * 0.07 * Math.sin(v.y * 47 + 1.3) + far * 0.03 * Math.sin(a * 2 + v.y * 110); p.setXYZ(i, v.x * r, v.y, v.z * r); }
  geo.computeVertexNormals();
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.2, roughness: 0.92 })); m.rotation.z = Math.PI / 2; m.position.y = -0.0081; m.receiveShadow = true; return m;
}
