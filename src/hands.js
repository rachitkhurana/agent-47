// Reads hand landmarks over time: waving, pointing, thumbs up, sudden lunges. Touch lives in reach.js.
const TIPS = [4, 8, 12, 16, 20], PIPS = [3, 6, 10, 14, 18], d = (p, i, j, asp) => Math.hypot((p[i * 2] - p[j * 2]) * asp, p[i * 2 + 1] - p[j * 2 + 1]);

export class Hands {
  constructor(on) { this.on = on; this.reset(); }
  reset() { this.log = []; this.cool = {}; this.held = {}; this.label = ''; this.spot = null; this.movedAt = -1e9; this.seenAt = -1e9; }
  ready(k, now, wait) { if (now < (this.cool[k] || 0)) return false; this.cool[k] = now + wait; return true; }
  hold(k, yes, now) { if (!yes) { this.held[k] = 0; return 0; } this.held[k] ||= now; return now - this.held[k]; }

  see(list, asp, now) {
    if (!list?.length) { if (now - this.seenAt > 350) { this.log = []; this.held = {}; this.spot = null; this.label = ''; } return; }
    // stay with the hand we were watching, else take the biggest
    const mid = (p) => ({ x: (p[0] + p[10] + p[34]) / 3, y: (p[1] + p[11] + p[35]) / 3 }), big = (h) => d(h.pts, 0, 9, asp);
    const h = [...list].sort((a, b) => { if (!this.spot) return big(b) - big(a); const A = mid(a.pts), B = mid(b.pts), s = this.spot; return Math.hypot(A.x - s.x, A.y - s.y) - Math.hypot(B.x - s.x, B.y - s.y); })[0];
    const p = h.pts, size = Math.max(0.02, Math.max(big(h), d(p, 5, 17, asp) * 1.2)), c = mid(p), reach = TIPS.map((t) => d(p, t, 0, asp) / size);
    const ext = TIPS.map((t, i) => (i === 0 ? d(p, 4, 17, asp) > d(p, 3, 17, asp) * 1.1 : d(p, t, 0, asp) > d(p, PIPS[i], 0, asp) * 1.12));
    this.seenAt = now; this.spot = c; this.log.push({ t: now, x: c.x * asp, y: c.y, tx: p[24] * asp, size, reach, ext }); while (now - this.log[0].t > 1500) this.log.shift();
    const L = this.log, last = L.at(-1), back = (ms) => L.find((q) => now - q.t <= ms) || last;
    const o = back(250), dt = Math.max(0.05, (now - o.t) / 1000), speed = Math.hypot(last.x - o.x, last.y - o.y) / size / dt; if (speed > 0.9) this.movedAt = now;
    this.label = 'hand';

    // lunge: the hand grows fast
    const r = back(330); if (L.length > 4 && size / r.size > 1.6 && size > 0.2 && this.ready('rush', now, 4000)) return this.on.rush();
    if (this.touching) { this.held = {}; return; }                                  // close to her, gestures are just touching
    // wave: an open hand swinging side to side
    const open = L.filter((q) => q.ext.slice(1).filter(Boolean).length >= 3).length / L.length > 0.6;
    let turns = 0, edge = L[0].tx, dir = 0; for (const q of L) { const m = q.tx - edge; if (dir >= 0 && m > 0) edge = q.tx; else if (dir <= 0 && m < 0) edge = q.tx; else if (Math.abs(m) > 0.4 * size) { turns++; edge = q.tx; dir = Math.sign(m); } if (!dir && Math.abs(q.tx - L[0].tx) > 0.4 * size) dir = Math.sign(q.tx - L[0].tx); }
    const waving = open && turns >= 2; if (waving) { this.label = 'waving'; this.waveAt = now; if (this.ready('wave', now, 5000)) this.on.wave(); return; }
    // pointing sideways, up or down (not straight at the camera)
    const px = p[16] - p[10], py = p[17] - p[11], len = Math.hypot(px * asp, py) / size, point = ext[1] && !ext[2] && !ext[3] && !ext[4] && len > 0.45 && speed < 2.5;
    if (this.hold('point', point, now) > 300) { this.label = 'pointing'; const m = Math.hypot(px * asp, py); this.on.point({ x: (px * asp) / m, y: py / m }); return; }
    if (this.hold('up', h.name === 'Thumb_Up' && h.score > 0.5, now) > 350) { this.label = 'thumbs up'; if (this.ready('up', now, 7000)) this.on.thumb(); }
  }
  // worth looking at: moving now, or just arrived
  get interesting() { return this.spot && performance.now() - this.movedAt < 1600; }
}
