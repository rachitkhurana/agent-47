// Replays a recording (track-record.mjs) through the depth fit and smoothing. node tools/track-tune.mjs [grid]
import { readFileSync } from 'node:fs'; import { Track, FEEL, TUNE } from '../src/handfit.js';
const D = JSON.parse(readFileSync(new URL('../renders/track.json', import.meta.url))), med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const truthAt = (T, t) => { let i = T.findIndex((q) => q.now >= t); if (i < 1) i = i < 0 ? T.length - 1 : 1; const a = T[i - 1], c = T[i], k = Math.min(1, Math.max(0, (t - a.now) / (c.now - a.now))); return a.p.map((x, j) => x + (c.p[j] - x) * k); };
const CACHE = {}, SPAN = [[5, 8], [9, 12], [13, 16], [17, 20]], FWD = ['reach', 'poke', 'farpoke', 'side'];
function run(show) {
  const R = {};
  for (const m in D) {
    const { rows, truth } = D[m], tr = new Track(), P = [], Q = []; let i = 0; const t0 = rows[0].now, t1 = rows.at(-1).now, C = (CACHE[m] ??= {});
    for (let t = t0; t < t1; t += 1000 / 60) { while (i < rows.length && rows[i].now <= t) { const r = rows[i++]; if (r.h.length) tr.feed(r.h[0], 4 / 3, r.at, r.now); } if (t - tr.seenAt > 280) continue; const p = tr.at(t).slice(); if (t - t0 < 400) continue; P.push(p); Q.push((C[t] ??= truthAt(truth, t))); }
    const err = (k) => P.map((p, j) => (p[k] - Q[j][k]) * 1000), x = err(24), y = err(25), z = err(26), b = [x, y, z].map(med); let sh = 0, ang = 0; for (let j = 2; j < P.length; j++) sh += Math.hypot(...[24, 25, 26].map((k) => P[j][k] - 2 * P[j - 1][k] + P[j - 2][k])) * 1000;
    for (let j = 0; j < P.length; j++) for (const [a, c] of FWD.includes(m) ? [SPAN[0]] : SPAN) { const v = [0, 1, 2].map((k) => P[j][c * 3 + k] - P[j][a * 3 + k]), w = [0, 1, 2].map((k) => Q[j][c * 3 + k] - Q[j][a * 3 + k]); ang += (Math.acos(Math.min(1, (v[0] * w[0] + v[1] * w[1] + v[2] * w[2]) / Math.hypot(...v) / Math.hypot(...w))) * 57.3) / (FWD.includes(m) ? 1 : 4); }
    const ref = med(Q.map((q) => q[26])), mz = med(P.map((p) => p[26])); let best = [0, -1e9]; if (FWD.includes(m)) for (let l = 0; l < 24; l++) { let s = 0; for (let j = l; j < P.length; j++) s += (P[j][26] - mz) * (Q[j - l][26] - ref); s /= P.length - l; if (s > best[1]) best = [l, s]; }
    R[m] = { place: x.reduce((a, _, j) => a + Math.hypot(x[j] - b[0], y[j] - b[1]), 0) / x.length, depth: z.reduce((a, q) => a + Math.abs(q - b[2]), 0) / z.length, off: b[2], shake: sh / P.length, ang: ang / P.length, lag: best[0] * 16.7 };
    if (show) console.log(m.padEnd(8), Object.entries(R[m]).map(([k, v]) => `${k} ${v.toFixed(k === 'shake' ? 2 : 0).padStart(5)}`).join('  '));
  }
  const use = Object.keys(R).filter((m) => m !== 'tilt'), mean = (k, l = use) => l.reduce((a, m) => a + Math.abs(R[m][k]), 0) / l.length, offs = use.map((m) => R[m].off); return { place: mean('place'), depth: mean('depth'), spread: Math.max(...offs) - Math.min(...offs), shake: mean('shake'), ang: mean('ang', FWD), lag: mean('lag', FWD) };
}
const line = (r) => Object.entries(r).map(([k, v]) => `${k} ${v.toFixed(k === 'shake' ? 2 : 0)}`).join('  '), score = (r) => r.place + r.depth + 0.35 * r.spread + 7 * r.shake + 0.5 * r.ang + 0.1 * r.lag; console.log(line(run(true)));
if (process.argv[2] === 'grid') {
  const keep = JSON.stringify([FEEL, TUNE]), res = []; const trial = (f, u) => { const [F, U] = JSON.parse(keep); Object.assign(FEEL, F, f); Object.assign(TUNE, U, u); const r = run(); res.push({ s: score(r), r, f: JSON.stringify(FEEL), u: JSON.stringify(TUNE), F: { ...FEEL }, U: { ...TUNE } }); }; const top = (n) => { res.sort((a, b) => a.s - b.s); res.slice(0, n).forEach((x) => console.log(x.s.toFixed(1), line(x.r), x.f, x.u)); return res[0]; };
  for (const point of [0.002, 0.004, 0.007]) for (const bone of [0.0015, 0.004]) for (const guess of [0.012, 0.018, 0.025, 0.04]) for (const flat of [0.3, 0.6, 1]) trial({ deep: [2, 14, 0.12], ease: 0.035 }, { point, bone, guess, flat }); const a = top(4); res.length = 0; console.log('-- smoothing');
  for (const dm of [1.2, 2, 3]) for (const db of [8, 20, 40]) for (const dt of [0.06, 0.12, 0.2]) for (const ease of [0.025, 0.04]) for (const sm of [1, 2]) for (const ahead of [0.09, 0.14]) trial({ deep: [dm, db, dt], ease, ahead, shape: [sm, 8, 0.25] }, a.U); const b = top(4); Object.assign(FEEL, b.F); Object.assign(TUNE, b.U); run(true); console.log('BEST', b.f, b.u);
}
