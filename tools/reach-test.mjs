// A simulated hand in front of the webcam: depth accuracy, touching, reactions. Pictures go to renders.
import { chromium } from 'playwright';
const R = new URL('../renders/', import.meta.url).pathname, b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = new Set(); p.on('pageerror', (e) => errs.add(String(e))); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.add(m.text().slice(0, 600)));
await p.goto((process.env.URL || 'http://127.0.0.1:4747/') + '?plain'); await p.waitForFunction(() => window.agent47, null, { timeout: 60000 });
await p.evaluate(() => {
  const { reach, stage, life } = agent47, V = stage.camera.position.constructor, v = (x, y, z) => new V(x, y, z), asp = 4 / 3, F = 1.25; life.auto = false;
  const ids = [['wrist']], bones = (h) => [...h.bones.map((c, f) => (f ? c.slice(1) : c).map((x) => x.n))].flat();
  // hand points in webcam space. point: only the index finger stays straight
  window.fake = ({ side = 'right', at, dir = [0, -0.2, -1], point = true, noise = 0 }) => {
    const h = reach.hands[side], s = side === 'right' ? 1 : -1, names = ['wrist', ...bones(h)], d = v(...dir).normalize(), ac = v(s, 0, 0).addScaledVector(d, -d.x * s).normalize(), up = v().crossVectors(d, ac);
    const rest = names.map((n) => h.rest.pos[n].clone().sub(h.rest.pos.wrist)), al = rest[9].clone().normalize(), a0 = rest[5].clone().sub(rest[17]); a0.addScaledVector(al, -a0.dot(al)).normalize(); const u0 = v().crossVectors(al, a0);
    const put = (q) => v().addScaledVector(d, q.dot(al)).addScaledVector(ac, q.dot(a0)).addScaledVector(up, q.dot(u0)), w = rest.map(put);
    const down = v(0, 1, 0).addScaledVector(d, -d.y).normalize(); if (point) for (const f of [2, 3, 4]) { const k = 1 + f * 4, L = [1, 2, 3].map((i) => rest[k + i].distanceTo(rest[k + i - 1])); let c = w[k]; [1.3, 2.7, 3.6].forEach((t, i) => { c = c.clone().addScaledVector(d, Math.cos(t) * L[i]).addScaledVector(down, Math.sin(t) * L[i]); w[k + i + 1] = c; }); }
    const mid = w.reduce((a, q) => a.add(q), v()).divideScalar(21), n = () => (Math.random() - 0.5) * noise, world = new Float32Array(63), pts = new Float32Array(42), tip = v(...at), off = tip.clone().sub(w[8]);   // `at` is the index fingertip
    w.forEach((q, i) => { const c = q.clone().add(off); pts[i * 2] = (F * c.x) / c.z / asp + 0.5 + n() * 0.004; pts[i * 2 + 1] = (F * c.y) / c.z + 0.5 + n() * 0.004; q.sub(mid).toArray().forEach((x, j) => (world[i * 3 + j] = x + n() * 0.003)); });
    return { pts, world, side, name: 'None', score: 0, true: off.clone().add(mid).toArray() };
  };
  window.hold = (o) => { clearInterval(window.timer); if (o) window.timer = setInterval(() => reach.feed([fake(typeof o === 'function' ? o() : o)], asp, performance.now()), 40); };
  // the webcam position that puts the fingertip at a point in her scene
  window.toCam = (q) => reach.toWebcam(q, asp);
  window.v = v;
});
const shot = async (n) => { await p.screenshot({ path: `${R}reach-${n}.png` }); };
const state = () => p.evaluate(() => { const { reach, life } = agent47, t = reach.hands.right.tips[1]; return { state: reach.feel.state, act: life.act?.name, near: +(reach.feel.near * 1000).toFixed(1) + 'mm', tip: t.toArray().map((x) => +(x * 100).toFixed(1)).join(), gap: +(1000 * (reach.feel.lead?.gap ?? 9)).toFixed(1) + 'mm', lean: +life.c.lean.toFixed(1), yaw: +life.c.yaw.toFixed(1), pitch: +life.c.pitch.toFixed(1), zoom: +reach.zoom.toFixed(2) }; });
// the tip sits a little off because the drawn hand is smaller than the real one, so steer by what is seen
const go = async (target, ms, n, extra = {}) => { await p.evaluate(([t, extra]) => { const { reach } = agent47; window.err ||= { x: 0, y: 0, z: 0 }; hold(() => { const g = toCam(v(...t)), tip = reach.hands.right.tips[1]; if (reach.hands.right.on) { const s = toCam(tip); for (const k of 'xyz') err[k] += (g[k] - s[k]) * 0.12; } for (const k of 'xyz') err[k] = Math.max(-0.12, Math.min(0.12, err[k])); return { at: [g.x + err.x, g.y + err.y, g.z + err.z], noise: 0.6, ...extra }; }); }, [target, extra]); await p.evaluate((ms) => new Promise((ok) => { const { reach } = agent47, s = performance.now(); let q = null, still = s, st = ''; const f = (now) => { const t = reach.hands.right.tips[1]; if (!q || t.distanceTo(q) > 0.002 || st !== reach.feel.state) { q = t.clone(); st = reach.feel.state; still = now; } now - still > 450 || now - s > ms * 2 ? ok() : requestAnimationFrame(f); }; requestAnimationFrame(f); }), ms); console.log(n, await state()); await shot(n); };
await go([0.03, 0.06, 0.14], 1800, '1-hover'); await go([0, 0.058, 0.052], 1600, '2-beak'); await p.waitForTimeout(260); await shot('2b-beak'); await go([0.02, 0.062, 0.048], 1200, '3-beak-side');
await go([-0.004, 0.1, 0.02], 1600, '4-head'); await go([-0.008, 0.04, 0.036], 1500, '5-belly');
await go([0, 0.04, -0.03], 1200, '6-push-through'); await go([0.09, 0.05, -0.06], 1200, '6b-aside'); await go([0.0, 0.07, -0.07], 900, '6c-behind'); await go([0.1, 0.05, 0.1], 900, '6d-back-out'); await p.evaluate(() => hold(null)); await p.waitForTimeout(1500); console.log('gone', await state()); await shot('7-gone');
await p.evaluate(() => { for (const x of [0]) hold({ side: 'left', at: [0.02, 0.02, 0.42], point: false, dir: [0, -1, -0.15] }); }); await p.waitForTimeout(900); await shot('8-open-left'); await p.evaluate(() => { hold(null); agent47.look('face'); agent47.reach.zoom = 1; }); await p.waitForTimeout(600); await go([0, 0.058, 0.052], 1500, '9-close-nibble'); await go([0.012, 0.09, 0.03], 1500, '10-close-head');
console.log('problems', [...errs]); await b.close();
