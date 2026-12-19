// Measures hand tracking against a hand whose true position is known. node tools/track-test.mjs [move...]
import { chromium } from 'playwright';
const R = new URL('../renders/', import.meta.url).pathname, b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] }), p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 300)));
await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = async (c) => { const { makeCam } = await import('/tools/fake-cam.js'); window.cam = await makeCam(c.video.width?.ideal || c.video.width || 640, c.video.height?.ideal || c.video.height || 480); return cam.stream(); }; });
await p.goto((process.env.URL || 'http://127.0.0.1:4747/') + '?plain' + (process.env.CPU ? '&cpu' : '')); await p.waitForFunction(() => window.agent47); await p.click('[data-sense=camera]'); await p.waitForFunction(() => !document.querySelector('[data-sense=camera]').disabled && window.cam, null, { timeout: 60000 });
const moves = process.argv.slice(2).length ? process.argv.slice(2) : ['still', 'sway', 'fast', 'reach', 'poke', 'farpoke', 'curl'];
console.log('move      seen   updates/s  lag ms  place err mm  depth err mm  shake mm  finger err deg');
for (const m of moves) {
  const out = await p.evaluate(async (m) => {
    const { reach, sight } = agent47, seen = []; cam.set(m); await new Promise((r) => setTimeout(r, 900)); const keep = sight.onHands; let up = 0, got = 0; sight.onHands = (l, a, at) => { up++; if (l.length) got++; keep(l, a, at); };
    const t0 = performance.now(); await new Promise((ok) => { const f = () => { const h = Object.values(reach.hands).find((h) => h.on && h.live); seen.push({ now: performance.now(), side: h === reach.hands.right ? 'right' : h ? 'left' : null, p: h && Array.from(h.live.subarray(24, 27)), w: h && Array.from(h.live) }); performance.now() - t0 < 5200 ? requestAnimationFrame(f) : ok(); }; f(); }); sight.onHands = keep;
    const s = seen.filter((x) => x.p), T = cam.log, at = (t) => { let i = T.findIndex((q) => q.now >= t); if (i < 1) i = Math.max(1, T.length - 1); const a = T[i - 1], c = T[i], k = Math.min(1, Math.max(0, (t - a.now) / (c.now - a.now))); return a.pts.map((q, j) => q.clone().lerp(c.pts[j], k)); };
    if (!s.length) return { seen: 0, rate: up / 5.2, got: 0 };
    const score = (lag) => { const d = s.map((x) => { const q = at(x.now - lag)[8]; return [x.p[0] - q.x, x.p[1] - q.y, x.p[2] - q.z]; }), mean = [0, 1, 2].map((i) => d.reduce((a, q) => a + q[i], 0) / d.length); return { xy: d.reduce((a, q) => a + Math.hypot(q[0] - mean[0], q[1] - mean[1]), 0) / d.length, z: d.reduce((a, q) => a + Math.abs(q[2] - mean[2]), 0) / d.length, bias: mean }; };
    let best = { e: 9 }; if (m !== 'still') for (let l = 0; l < 320; l += 8) { const q = score(l), e = q.xy + (['reach', 'poke', 'farpoke'].includes(m) ? q.z : 0); if (e < best.e) best = { e, l }; } const L = best.l ?? 0, now = score(0), sc = score(L);
    let sh = 0, n = 0; for (let i = 2; i < s.length; i++) { const a = s[i - 2].p, c = s[i - 1].p, e = s[i].p; sh += Math.hypot(a[0] - 2 * c[0] + e[0], a[1] - 2 * c[1] + e[1], a[2] - 2 * c[2] + e[2]); n++; }
    let ang = 0, k = 0; for (const x of s) { const q = at(x.now - L); for (const [a, c] of [[5, 8], [9, 12], [13, 16], [17, 20]]) { const g = q[c].clone().sub(q[a]).normalize(), v = [0, 1, 2].map((i) => x.w[c * 3 + i] - x.w[a * 3 + i]), l = Math.hypot(...v); ang += Math.acos(Math.min(1, Math.max(-1, (v[0] * g.x + v[1] * g.y + v[2] * g.z) / l))) * 57.3; k++; } }
    return { seen: s.length / seen.length, got: got / up, rate: up / 5.2, lag: L, now: now.xy * 1000, z: sc.z * 1000, bias: sc.bias.map((x) => Math.round(x * 1000)), shake: (sh / n) * 1000, ang: ang / k, wrong: s.filter((x) => x.side !== 'right').length / s.length };
  }, m);
  console.log(m.padEnd(9), `${Math.round(out.seen * 100)}%`.padEnd(6), out.rate.toFixed(0).padEnd(10), String(out.lag ?? '-').padEnd(7), (out.now ?? 0).toFixed(1).padEnd(13), (out.z ?? 0).toFixed(1).padEnd(13), (out.shake ?? 0).toFixed(2).padEnd(9), (out.ang ?? 0).toFixed(0), ' offset', out.bias, 'found', Math.round(out.got * 100) + '%', 'wrong side', Math.round((out.wrong || 0) * 100) + '%', 'cost', await p.evaluate(() => Math.round(agent47.sight.cost)));
  await p.evaluate(() => { const c = document.createElement('canvas'); c.width = cam.canvas.width; c.height = cam.canvas.height; c.getContext('2d').drawImage(cam.canvas, 0, 0); window.shot = c.toDataURL('image/jpeg'); }); const d = await p.evaluate(() => shot); (await import('node:fs')).writeFileSync(`${R}track-${m}-cam.jpg`, Buffer.from(d.split(',')[1], 'base64')); await p.screenshot({ path: `${R}track-${m}.png` });
}
await b.close();
