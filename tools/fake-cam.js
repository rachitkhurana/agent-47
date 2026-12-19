// A pretend webcam: a lifelike hand moving in a known way, so tracking can be measured against the truth.
import * as T from 'three';
import { loadHand, shape, write } from '/src/reach.js';
const V = (x, y, z) => new T.Vector3(x, y, z);
export const MOVES = {   // fingertip place in webcam metres, where the fingers aim, and how curled the three outer fingers are
  still: () => ({ at: [0.03, 0.02, 0.42], dir: [0, -1, -0.35], curl: 0 }),
  sway: (t) => ({ at: [0.1 * Math.sin(t * 2.6), 0.02, 0.45], dir: [0.15 * Math.cos(t * 2.6), -1, -0.3], curl: 0 }),
  fast: (t) => ({ at: [0.13 * Math.sin(t * 6), 0.05 * Math.cos(t * 4), 0.48], dir: [0.2, -1, -0.3], curl: 0 }),
  reach: (t) => ({ at: [0.02, 0.02, 0.45 - 0.11 * (0.5 - 0.5 * Math.cos(t * 1.8))], dir: [0, -0.6, -1], curl: 0.9 }),
  poke: (t) => ({ at: [0.02, 0.02, 0.4 - 0.06 * (0.5 - 0.5 * Math.cos(t * 1.8))], dir: [0, -0.12, -1], curl: 0.9 }),
  farpoke: (t) => ({ at: [0.02, 0.02, 0.55 - 0.1 * (0.5 - 0.5 * Math.cos(t * 1.8))], dir: [0, -0.35, -1], curl: 0.9 }),
  tilt: (t) => ({ at: [0.02, 0, 0.45], dir: [0, -1, -0.9 - 0.9 * Math.sin(t * 1.6)], curl: 0 }),
  side: (t) => ({ at: [0.05, 0.02, 0.45 - 0.1 * (0.5 - 0.5 * Math.cos(t * 1.8))], dir: [0.6, -0.4, -1], curl: 0.9 }),
  curl: (t) => ({ at: [0, 0.02, 0.45], dir: [0, -1, -0.3], curl: 0.5 - 0.5 * Math.cos(t * 2.4) }),
};
export async function makeCam(w, h) {
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(w, h, false); r.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera((2 * Math.atan(0.5 / 1.25) * 180) / Math.PI, w / h, 0.02, 5); cam.rotation.set(Math.PI, 0, 0);   // looks along +z with y down, as webcam points do
  const bg = document.createElement('canvas'); bg.width = 640; bg.height = 480; const g = bg.getContext('2d'); g.fillStyle = '#8f9aa0'; g.fillRect(0, 0, 640, 480); for (let i = 0; i < 40; i++) { g.fillStyle = `hsl(${(i * 67) % 360} 18% ${30 + ((i * 13) % 45)}%)`; g.fillRect((i * 97) % 640, (i * 53) % 480, 40 + ((i * 31) % 120), 30 + ((i * 17) % 110)); } scene.background = new T.CanvasTexture(bg); scene.background.colorSpace = T.SRGBColorSpace; scene.backgroundIntensity = 0.8;
  scene.add(new T.HemisphereLight('#ffffff', '#6a5548', 1.6)); const k = new T.DirectionalLight('#fff3e2', 2.4); k.position.set(-0.4, -0.7, -0.5); scene.add(k);
  const hand = await loadHand('right'), skin = new T.MeshStandardMaterial({ color: '#b9805f', roughness: 0.65 }); hand.g.visible = true; hand.g.traverse((o) => { if (o.isSkinnedMesh) { if (o.renderOrder === 10) o.visible = false; else o.material = skin; } }); scene.add(hand.g);
  const arm = new T.Mesh(new T.CapsuleGeometry(0.03, 0.24, 8, 24), skin), sleeve = new T.Mesh(new T.CylinderGeometry(0.043, 0.05, 0.2, 24), new T.MeshStandardMaterial({ color: '#39465c', roughness: 0.9 })); scene.add(arm, sleeve);
  const names = ['wrist', ...hand.bones.map((c, f) => (f ? c.slice(1) : c).map((x) => x.n)).flat()], rest = names.map((n) => hand.rest.pos[n].clone().sub(hand.rest.pos.wrist)), al = rest[9].clone().normalize(), a0 = rest[5].clone().sub(rest[17]); a0.addScaledVector(al, -a0.dot(al)).normalize(); const u0 = V().crossVectors(al, a0);
  const points = ({ at, dir, curl }) => {
    const d = V(...dir).normalize(), ac = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), up = V().crossVectors(d, ac), w = rest.map((q) => V().addScaledVector(d, q.dot(al)).addScaledVector(ac, q.dot(a0)).addScaledVector(up, q.dot(u0))), down = up.clone().multiplyScalar(up.y * 1 + up.z * -0 > 0 ? 1 : -1);
    const palmSide = V().crossVectors(ac, d);   // a right hand's palm faces this way
    for (const f of [2, 3, 4]) { const s = 1 + f * 4, L = [1, 2, 3].map((i) => rest[s + i].distanceTo(rest[s + i - 1])); let c = w[s]; [1.3, 2.7, 3.5].forEach((t, i) => { const t2 = t * curl, straight = w[s + i + 1].clone().sub(w[s + i]).normalize(); c = c.clone().addScaledVector(curl > 0.02 ? d.clone().multiplyScalar(Math.cos(t2)).addScaledVector(palmSide, Math.sin(t2)) : straight, L[i]); w[s + i + 1] = c; }); }
    const off = V(...at).sub(w[8]); return { w, wrist: off, d };
  };
  let truth, move = 'still', t0 = performance.now(); const log = [];
  const draw = (now) => {
    const p = points(MOVES[move]((now - t0) / 1000)); shape(hand, p.w); write(hand, p.wrist, 1); const back = p.w[0].clone().sub(p.w[9]).normalize().lerp(V(0, 0.55, 0.6), 0.45).normalize(), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), back);
    arm.position.copy(p.wrist).addScaledVector(back, 0.12); arm.quaternion.copy(q); sleeve.position.copy(p.wrist).addScaledVector(back, 0.23); sleeve.quaternion.copy(q); r.render(scene, cam);
    truth = { now, pts: p.w.map((x) => x.clone().add(p.wrist)) }; log.push(truth); if (log.length > 300) log.shift();
  };
  let last = 0; const loop = (now) => { requestAnimationFrame(loop); if (now - last < 32) return; last = now; draw(now); }; requestAnimationFrame(loop);
  return { canvas: r.domElement, stream: () => r.domElement.captureStream(30), set: (m) => { move = m; t0 = performance.now(); log.length = 0; }, log, get truth() { return truth; } };
}
