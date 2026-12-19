// Simulated hands at 20 fps with tracking jitter. Expected event for each, including none.
import { Hands } from '../src/hands.js';
const base = [[0, 0], [-0.35, -0.2], [-0.6, -0.45], [-0.8, -0.7], [-0.95, -0.9], [-0.3, -0.95], [-0.35, -1.35], [-0.38, -1.6], [-0.4, -1.85], [0, -1], [0, -1.45], [0, -1.75], [0, -2], [0.25, -0.92], [0.28, -1.3], [0.3, -1.6], [0.32, -1.8], [0.48, -0.8], [0.55, -1.1], [0.6, -1.3], [0.64, -1.5]];
const curlF = (pts, f, k) => { const b = 5 + f * 4; for (let j = 1; j < 4; j++) { const p = pts[b + j], m = pts[b]; p[0] = m[0] + (p[0] - m[0]) * (1 - k * 0.9); p[1] = m[1] + (p[1] - m[1]) * (1 - k * 1.1); } };
const A = 4 / 3, noise = () => (Math.random() - 0.5) * 0.004;
function hand({ x = 0.5, y = 0.6, size = 0.15, rot = 0, curl = [0, 0, 0, 0] }) { const p = base.map((q) => [...q]); curl.forEach((k, f) => curlF(p, f, k)); const c = Math.cos(rot), s = Math.sin(rot); return Float32Array.from(p.flatMap(([a, b]) => [x + ((a * c - b * s) * size) / A + noise(), y + (a * s + b * c) * size + noise()])); }
const W = 2 * Math.PI, cases = {
  'still open hand': [() => ({}), []], 'resting fist': [() => ({ curl: [1, 1, 1, 1] }), []],
  'hand drifting across': [(t) => ({ x: 0.2 + 0.15 * t }), []], 'reaching past once and back': [(t) => ({ x: 0.5 + 0.25 * Math.sin(Math.min(t, 2) * Math.PI / 2) }), []],
  'lifting a cup (slow closing hand)': [(t) => ({ y: 0.8 - 0.1 * t, curl: Array(4).fill(Math.min(0.8, t / 3)) }), []],
  'wave from the elbow': [(t) => ({ x: 0.5 + 0.09 * Math.sin(W * 1.6 * t) }), ['wave']], 'wave from the wrist': [(t) => ({ rot: 0.45 * Math.sin(W * 2 * t) }), ['wave']], 'small far-away wave': [(t) => ({ size: 0.07, x: 0.5 + 0.045 * Math.sin(W * 1.8 * t) }), ['wave']],
  'wiggling fingers (touch decides, not gestures)': [(t) => ({ curl: [0, 1, 2, 3].map((k) => 0.35 + 0.3 * Math.sin(W * 3 * t + k * 0.8)) }), []],
  'pointing left': [() => ({ rot: -Math.PI / 2, curl: [0, 1, 1, 1] }), ['point']], 'pointing right': [() => ({ rot: Math.PI / 2, curl: [0, 1, 1, 1] }), ['point']], 'pointing up': [() => ({ curl: [0, 1, 1, 1] }), ['point']],
  'lunge at her': [(t) => ({ size: t < 2 ? 0.12 : Math.min(0.42, 0.12 + (t - 2) * 1.1) }), ['rush']], 'hand comes closer slowly': [(t) => ({ size: 0.1 + 0.06 * t }), []],
};
let bad = 0;
for (const [name, [f, want]] of Object.entries(cases)) for (let run = 0; run < 20; run++) {
  const got = new Set(), dirs = [], H = new Hands(Object.fromEntries(['wave', 'rush', 'scritch', 'thumb', 'point'].map((k) => [k, (d) => { got.add(k); if (k === 'point') dirs.push(d); }])));
  for (let i = 0; i < 90; i++) H.see([{ pts: hand(f(i / 20)), name: '', score: 0 }], A, 1000 + i * 50);
  const ok = [...got].sort().join() === want.join() && (name !== 'pointing left' || dirs.at(-1).x < -0.9) && (name !== 'pointing right' || dirs.at(-1).x > 0.9) && (name !== 'pointing up' || dirs.at(-1).y < -0.9);
  if (!ok) { bad++; console.log('FAIL', name, 'got', [...got], 'want', want, dirs.at(-1) || ''); break; }
}
console.log(bad ? `${bad} failing` : `all ${Object.keys(cases).length} cases pass, 20 runs each`);
