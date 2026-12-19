// Her voice, synthesised. Chip contours (kHz) were measured from her old videos; calls and warble follow typical budgie patterns.
const R = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
const CHIPS = [[4.0, 3.9, 3.8, 4.0, 3.9, 3.8], [3.8, 3.8, 3.9, 4.2, 4.2, 4.1, 3.9], [4.8, 4.9, 4.9, 4.8, 4.7], [4.9, 4.9, 4.8, 4.6], [4.3, 4.3, 4.0, 3.8, 3.9], [5.1, 5.2, 5.1]];
const chip = (t, k = 1) => ({ t, d: R(0.035, 0.06), f: pick(CHIPS).map((x) => x * k), a: R(0.5, 0.8) });
const call = (t) => { const b = R(2.9, 3.4), n = 9; return { t, d: R(0.12, 0.17), f: Array.from({ length: n }, (_, i) => b + 0.55 * Math.sin((i / (n - 1)) * Math.PI) + (i % 2 ? 0.16 : -0.16)), a: 0.9 }; };
const trill = (t) => ({ t, d: R(0.14, 0.26), f: [R(2.6, 3.4), R(3, 4)], a: 0.5, am: R(38, 62) });
const sweep = (t) => { const a = R(2.3, 3.2), b = R(3.4, 4.6); return { t, d: R(0.05, 0.1), f: Math.random() < 0.5 ? [a, b] : [b, a * 1.05], a: 0.65 }; };
const croak = (t) => ({ t, d: R(0.06, 0.1), f: [R(1.3, 1.7), R(1.1, 1.5)], a: 0.35, rough: 1 });

// A song is a list of notes {t, d, f: kHz curve, a, am?, rough?}. The beak follows the same list.
export const SONGS = {
  chips() { let t = 0; return Array.from({ length: 1 + ((Math.random() * 4) | 0) }, () => { const n = chip(t); t += n.d + R(0.07, 0.2); return n; }); },
  hello() { const a = call(0), b = call(a.d + R(0.09, 0.16)); return Math.random() < 0.5 ? [a] : [a, b]; },
  warble() { let t = 0; return Array.from({ length: 9 + ((Math.random() * 12) | 0) }, () => { const n = pick([chip, chip, sweep, sweep, sweep, trill, croak, call])(t); n.a *= R(0.55, 1); t += n.d + (Math.random() < 0.15 ? R(0.15, 0.32) : R(0.012, 0.06)); return n; }); },
  alarm() { return [0, 0.11].map((t) => ({ t, d: 0.075, f: [2.6, 3.3, 2.4], a: 0.9, rough: 1 })); },
  murmur() { let t = 0; return Array.from({ length: 3 }, () => { const n = { ...croak(t), a: 0.16 }; t += n.d + R(0.05, 0.2); return n; }); },
  // Answers a whistle: your pitch curve, moved into her range and sped up.
  echo(curve) {
    const c = curve.filter((x) => x > 0); if (c.length < 3) return SONGS.hello();
    let m = [...c].sort((a, b) => a - b)[c.length >> 1], k = 1; while (m * k < 2300) k *= 2; while (m * k > 4800) k /= 2;
    const n = Math.min(12, c.length); return [{ t: 0, d: Math.min(0.9, Math.max(0.14, c.length * 0.011)), f: Array.from({ length: n }, (_, i) => (c[Math.round((i / (n - 1)) * (c.length - 1))] * k) / 1000), a: 0.8 }, ...(Math.random() < 0.5 ? [] : [chip(Math.min(0.9, c.length * 0.011) + 0.16)])];
  },
};
export const songLength = (s) => Math.max(...s.map((n) => n.t + n.d));

export function playSong(ctx, out, song, at = ctx.currentTime + 0.02) {
  for (const n of song) {
    const t = at + n.t, N = 48, f = new Float32Array(N), a = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), x = u * (n.f.length - 1), j = Math.min(n.f.length - 2, x | 0), s = x - j, e = s * s * (3 - 2 * s);
      f[i] = 1000 * (n.f[j] + (n.f[j + 1] - n.f[j]) * e) * (1 + (Math.random() - 0.5) * 0.006);
      a[i] = n.a * Math.sin(Math.PI * u ** 0.75) ** 0.7; if (i === 0 || i === N - 1) a[i] = 0;
    }
    const g = ctx.createGain(); g.gain.value = 0; g.gain.setValueCurveAtTime(a, t, n.d); g.connect(out);
    for (const [h, amp] of n.rough ? [[1, 0.5], [2, 0.5], [3, 0.35], [4, 0.2]] : [[1, 1], [2, 0.1], [3, 0.025]]) {
      const o = ctx.createOscillator(), l = ctx.createGain(); l.gain.value = amp; o.frequency.value = f[0] * h; o.frequency.setValueCurveAtTime(f.map((x) => Math.min(x * h, 20000)), t, n.d); o.connect(l); 
      const am = n.am || (n.rough && 85);
      if (am) { const m = ctx.createOscillator(), mg = ctx.createGain(); m.frequency.value = am; mg.gain.value = amp * 0.9; m.connect(mg); mg.connect(l.gain); m.start(t); m.stop(t + n.d); }
      l.connect(g); o.start(t); o.stop(t + n.d + 0.01);
    }
  }
  return at + songLength(song);
}

export class Voice {
  constructor() { this.on = false; this.until = 0; }
  async start() {
    if (!this.ctx) {
      const c = this.ctx = new AudioContext(), dry = c.createGain(), wet = c.createGain(), rv = c.createConvolver(); this.bus = c.createGain();
      const L = (c.sampleRate * 0.35) | 0, b = c.createBuffer(2, L, c.sampleRate);          // small soft room
      for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.055)); }
      rv.buffer = b; dry.gain.value = 0.16; wet.gain.value = 0.02; this.bus.connect(dry).connect(c.destination); this.bus.connect(rv).connect(wet).connect(c.destination);
    }
    await this.ctx.resume(); this.on = true;
  }
  stop() { this.on = false; }
  sing(song, delay) { if (this.on) this.until = playSong(this.ctx, this.bus, song, this.ctx.currentTime + delay); }
  get busy() { return this.on && this.ctx.currentTime < this.until + 0.45; }
}
