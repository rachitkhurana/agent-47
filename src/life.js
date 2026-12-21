import { CHANNELS } from './rig.js';
import { SONGS, songLength } from './voice.js';

// Her behaviour. Reflexes (breath, blink, glances, balance) always run; one action at a time plays over them.
const R = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0], clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };
const bump = (t, a, b, c, d) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)));   // up a..b, down c..d

const back = (x) => { x = clamp(x, 0, 1) - 1; return 1 + 2 * x * x * x + x * x; };   // eases out with a small overshoot
const sw = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1));
// One wingbeat at phase p (0 = top). Downstroke is the long, open half; on the way up the wrist folds early, the hand twists later (it trails the arm) and everything unfurls at the top.
export const beat = (p, lo = -12, hi = 65, fo = 0.6, tw = -22) => {
  p -= Math.floor(p); const arm = p < 0.58 ? sw(p / 0.58) : 1 - sw((p - 0.58) / 0.42), q = (p + 0.42) % 1, r = (p + 0.32) % 1;
  const f = sw(q / 0.14) * (1 - sw((q - 0.3) / 0.14)), t = sw(r / 0.14) * (1 - sw((r - 0.34) / 0.14));
  return { lift: hi + (lo - hi) * arm, fold: fo * f, twist: tw * t, spread: -0.16 * f };
};

// Critically damped follower: no overshoot unless asked for.
class Spring {
  constructor(hz, damp = 1) { this.w = hz * 6.283; this.z = damp; this.x = 0; this.v = 0; }
  to(target, dt) { const n = Math.ceil(dt / 0.006), h = dt / n; for (let i = 0; i < n; i++) { this.v += (this.w * this.w * (target - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; }
}

// Each action returns channel offsets at time t. `head` is how far it takes over where she looks.
const ACTIONS = {
  ruffle() {                                                                       // puff up, shake it out, settle
    const T = R(2.1, 2.7);
    return { T, f: (t) => { const s = bump(t, 0.45, 0.6, 1.05, 1.45), p = t * 6.283 * 9.5; return { head: bump(t, 0.1, 0.4, 1.4, 1.8), fluff: bump(t, 0.05, 0.5, 1.3, T), yaw: s * 13 * Math.sin(p), tilt: s * 9 * Math.sin(p + 0.8), shake: s * 5 * Math.sin(p - 0.9), spread: 0.1 * bump(t, 0.35, 0.55, 1.2, 1.6), tailYaw: s * 6 * Math.sin(p - 1.6), blink: bump(t, 0.35, 0.45, 1.25, 1.4), pitch: 5 * bump(t, 0.1, 0.4, 1.3, 1.7) }; } };
  },
  preen() {
    const side = pick([-1, 1, 0]), n = 3 + ((Math.random() * 3) | 0), stops = []; let t0 = 0.5;
    for (let i = 0; i < n; i++) {                                                   // several spots, each nibbled then drawn through
      const d = R(0.9, 1.7);
      stops.push({ t0, d, yaw: side ? side * R(96, 116) : R(-30, 30), pitch: side ? R(24, 36) : R(30, 39), tilt: side ? side * R(12, 24) : R(-10, 10), hz: R(7, 10) });
      t0 += d + R(0.1, 0.5);
    }
    const T = t0 + 0.5;
    const pos = new Spring(4.2), pp = new Spring(3.6), pt = new Spring(3.4); let last = 0;
    return { T, f: (t) => {
      const dt = clamp(t - last, 0, 0.05); last = t;
      const s = stops.findLast((q) => t >= q.t0 - 0.25) || stops[0], k = clamp((t - s.t0) / s.d, 0, 1), on = bump(t, 0.05, 0.4, T - 0.5, T - 0.1);
      const nib = bump(t, s.t0, s.t0 + 0.09, s.t0 + 0.58 * s.d, s.t0 + 0.58 * s.d + 0.09), draw = ease((k - 0.6) / 0.4);
      const w = Math.sin((t - s.t0) * 6.283 * s.hz);
      return { head: on, yaw: on * pos.to(s.yaw - Math.sign(s.yaw) * 10 * draw, dt), pitch: on * (pp.to(s.pitch - 9 * draw, dt) + nib * 1.6 * w), tilt: on * pt.to(s.tilt, dt), beak_open: on * nib * (0.22 + 0.2 * w), fluff: 0.32 * on, lean: 2 * on, spreadL: side > 0 ? 0.07 * on : 0, spreadR: side < 0 ? 0.07 * on : 0, blink: nib * 0.45 * on };
    } };
  },
  stretch() {                                                                      // one wing down and back with that leg, maybe the other side, maybe both up to finish
    const S = pick(['L', 'R']), segs = []; let t0 = 0.2;
    const add = (side, hold) => { const d = 1.05 + hold; segs.push({ side, t0, t1: t0 + d }); t0 += d + 0.1; };
    add(S, R(0.9, 1.4)); if (Math.random() < 0.4) add(S === 'L' ? 'R' : 'L', R(0.8, 1.2)); if (Math.random() < 0.5) add(0, R(0.8, 1.1));
    const T = t0 + 0.8;
    return { T, f: (t) => {
      const o = { head: 0, legL: 0, legR: 0 };
      const add = (k, v) => { o[k] = (o[k] || 0) + v; };
      for (const g of segs) {
        if (t < g.t0 || t > g.t1 + 0.3) continue; const e = back((t - g.t0) / 0.55) * (1 - ease((t - g.t1 + 0.5) / 0.5)), s = g.side === 'L' ? 1 : -1;
        if (g.side) { o.head = Math.max(o.head, 0.6 * e); add('spread' + g.side, 1.0 * e); add('lift' + g.side, -55 * e); add('sweep' + g.side, 55 * e); add('twist' + g.side, -10 * e); o['leg' + g.side] = e; add('lean', -3 * e); add('roll', s * 5 * e); add('sway', -s * 0.14 * e); add('tail', -6 * e); add('tailYaw', s * 9 * e); add('pitch', -6 * e); add('yaw', -s * 12 * e); }
        else { add('lift', 66 * e); add('spread', 0.8 * e); add('fold', 0.25 * e); add('lean', 5 * e); add('pitch', -5 * e); add('crouch', -0.05 * e); add('tail', 4 * e); }
      }
      return o; } };
  },
  shoulders() {                                                                    // both wings up over the back, a shrug
    const T = 1.9; return { T, f: (t) => { const e = back((t - 0.1) / 0.5) * (1 - ease((t - 1.15) / 0.55)); return { lift: 66 * e, spread: 0.8 * e, fold: 0.25 * e, lean: 5 * e, pitch: -5 * e, crouch: -0.05 * e }; } };
  },
  flap() {                                                                         // exercise on the perch: one or two bursts of ~9 beats a second
    const hz = R(8.2, 9.6), bursts = []; let s = 0.1;
    for (let i = 0, n = Math.random() < 0.35 ? 2 : 1; i < n; i++) { const c = Math.round(R(i ? 0.5 : 1, i ? 0.9 : 1.6) * hz), e = s + 0.14 + (c - 0.42) / hz; bursts.push({ s, e, c: c - 0.42 }); s = e + R(0.45, 0.7); }
    const T = bursts.at(-1).e + 0.9;
    return { T, f: (t) => {
      const g = bursts.findLast((b) => t >= b.s) || bursts[0], ph = clamp(hz * (t - g.s - 0.14), 0, g.c);
      const arm = back((t - g.s) / 0.15) * (1 - ease((t - g.e) / 0.12)), op = ease((t - g.s) / 0.14) * (1 - ease((t - g.e - 0.04) / 0.2)), tuck = bump(t, g.e + 0.08, g.e + 0.16, g.e + 0.2, g.e + 0.34);
      const L = beat(ph), Rr = beat(ph - 0.02, -10, 63), w = (b) => ({ lift: arm * b.lift, spread: op * (0.95 + b.spread), fold: arm * b.fold + 0.35 * tuck, twist: arm * b.twist });
      const l = w(L), r = w(Rr), bob = op * Math.cos(6.283 * (ph - 0.29)), body = op, set = bump(t, g.e + 0.2, g.e + 0.3, g.e + 0.4, g.e + 0.7) * Math.sin((t - g.e) * 6.283 * 11);
      return { liftL: l.lift, spreadL: l.spread, foldL: l.fold, twistL: l.twist, liftR: r.lift, spreadR: r.spread, foldR: r.fold, twistR: r.twist, lean: 5 * body, pitch: -6 * body, tail: -6 * body - 2 * bob * body, crouch: 0.1 * body + 0.028 * bob, shake: 1.5 * set, tailYaw: 3 * set, fluff: 0.04 * body };
    } };
  },
  quiver() {                                                                       // wings barely lifted, a fast tremble
    const T = R(0.8, 1.2), hz = R(15, 19);
    return { T, f: (t) => { const e = bump(t, 0.08, 0.28, T - 0.25, T - 0.04), w = Math.sin(t * 6.283 * hz), v = Math.sin(t * 6.283 * hz * 0.5 + 1); return { lift: e * (14 + 3 * w), spread: e * (0.3 + 0.05 * Math.sin(t * 6.283 * hz + 1.3)), fold: e * 0.1, twist: e * 3 * w, lean: 2 * e, pitch: -3 * e, shake: 0.8 * e * v, tail: -1.5 * e + 0.8 * e * w, fluff: 0.05 * e }; } };
  },
  hop(life) {                                                                      // a sideways hop along the perch
    const from = life.x, dir = Math.abs(from) > 1.2 ? -Math.sign(from) : pick([-1, 1]), to = clamp(from + dir * R(1, 2), -2.4, 2.4), T = 0.75;
    return { T, f: (t) => { const a = clamp((t - 0.2) / 0.2, 0, 1); life.x = from + (to - from) * a; return { jump: 4 * 0.75 * a * (1 - a), crouch: -0.17 * bump(t, 0, 0.14, 0.16, 0.22) - 0.15 * bump(t, 0.38, 0.45, 0.48, 0.68), roll: dir * -4 * bump(t, 0.05, 0.2, 0.35, 0.6), spread: 0.12 * bump(t, 0.16, 0.24, 0.36, 0.5), tail: 7 * bump(t, 0.36, 0.46, 0.5, 0.72) }; } };
  },
  tilt() {                                                                         // curious: holds you with one eye
    const s = pick([-1, 1]), T = R(1.4, 2.6); return { T, f: (t) => { const e = bump(t, 0, 0.16, T - 0.18, T); return { tilt: s * 24 * e, yaw: s * -9 * e, pitch: 3 * e }; } };
  },
  chirp(life, song = SONGS[pick(['chips', 'chips', 'hello', life.mood === 'playful' ? 'warble' : 'chips'])]()) {   // beak follows the notes
    const T = songLength(song) + 0.3; life.voice?.sing(song, 0.1);
    return { T, f: (t) => { let o = 0; for (const n of song) { const u = (t - 0.1 - n.t) / n.d; if (u > -0.4 && u < 1.5) o = Math.max(o, bump(u, -0.4, 0.25, 0.7, 1.5) * (0.35 + 0.65 * n.a) * Math.min(1, n.d / 0.07 + 0.35)); } return { beak_open: 0.6 * o, pitch: -4 * bump(t, 0, 0.12, T - 0.15, T) - 2 * o, breath: 0.4 * o, tail: 2.2 * o, fluff: 0.06 * bump(t, 0, 0.1, T - 0.1, T) }; } };
  },
  startle() {                                                                      // freeze tall and slim
    const T = R(1.6, 2.4); return { T, f: (t) => { const e = bump(t, 0, 0.07, T - 0.8, T); return { crouch: 0.2 * e, fluff: -0.12 * e, lean: -4 * e, spread: 0.05 * e, pitch: -5 * e }; } };
  },
  scritch(life) {                                                                  // head down, puffed, eyes half shut, for as long as you keep going
    const s = pick([-1, 1]); let out = 0;
    return { T: 1e9, f: (t) => { if (!out && life.t > life.scritchUntil) { out = t; if (Math.random() < 0.5) life.later = 'ruffle'; } const e = ease(t / 0.7) * (out ? 1 - ease((t - out) / 0.8) : 1); if (out && t - out > 0.85) { life.act = null; life.nextAct = life.later ? life.t + 0.1 : life.t + 4; } const w = Math.sin(t * 1.1 + s); return { head: e, pitch: e * (25 + 3 * Math.sin(t * 2.1)), tilt: e * (s * 13 + 11 * w), yaw: e * 10 * w, fluff: 0.62 * e, blink: e * (0.62 + 0.16 * Math.sin(t * 0.9)), beak_open: 0, crouch: -0.07 * e, lean: 3 * e }; } };
  },
  nibble(life) {                                                                   // soft bites and scratches on your fingertip, for as long as it is there
    let out = 0, aim = { ...life.bite }, b = { t0: 0.3, d: 0.5, hz: 6, tilt: 0 };
    return { T: 1e9, f: (t) => { if (life.bite) { aim = life.bite; out = 0; } else if (!out) out = t; const e = ease(t / 0.28) * (out ? 1 - ease((t - out) / 0.4) : 1); if (out && t - out > 0.45) life.act = null;
      if (t > b.t0 + b.d) b = { t0: t + (Math.random() < 0.3 ? R(0.35, 0.9) : R(0.06, 0.2)), d: R(0.35, 0.9), hz: R(4.5, 7.5), tilt: R(-16, 16), drag: R(0, 4) };
      const on = bump(t, b.t0, b.t0 + 0.08, b.t0 + b.d - 0.08, b.t0 + b.d), w = 0.5 + 0.5 * Math.sin((t - b.t0) * 6.283 * b.hz); life.biteTilt = (life.biteTilt || 0) + (b.tilt - (life.biteTilt || 0)) * 0.12;
      return { head: e, yaw: e * aim.yaw, pitch: e * (aim.pitch + on * (b.drag || 0) * (w - 0.5)), tilt: e * life.biteTilt, lean: e * aim.lean, beak_open: e * (0.1 + on * 0.42 * w), fluff: 0.12 * e, blink: e * on * 0.18 }; } };
  },
  nap(life) {                                                                      // long doze; wake() ends it
    life.stay = true; let out = 0;
    return { T: 1e9, f: (t) => { if (!life.stay && !out) out = t; const e = ease(t / 2.5) * (out ? 1 - ease((t - out) / 0.9) : 1); if (out && t - out > 0.95) life.act = null; return { head: e, pitch: 9 * e + 1.2 * e * Math.sin(t * 0.5), yaw: 14 * e, tilt: 6 * e, fluff: 0.72 * e, crouch: -0.12 * e, blink: ease((t - 0.8) / 1.6) * (out ? 1 - ease((t - out) / 0.35) : 1) }; } };
  },
};
export const ACTION_NAMES = Object.keys(ACTIONS);

// How often she does each thing by herself, by mood.
const HABITS = {
  calm: { preen: 5, tilt: 2.5, ruffle: 1.2, stretch: 1, shoulders: 0.8, hop: 0.8, chirp: 1.5 },
  curious: { tilt: 6, hop: 2.5, chirp: 2.5, preen: 1, ruffle: 0.6 },
  playful: { hop: 5, chirp: 4, tilt: 3, flap: 1.4, quiver: 0.5, ruffle: 1 },
  sleepy: { preen: 1.2, ruffle: 0.7, shoulders: 0.5, nap: 1 },
};
const PACE = { calm: [4, 10], curious: [2.2, 6], playful: [1.4, 4], sleepy: [8, 18] };     // seconds between actions
const HOLD = { calm: [0.9, 3.4], curious: [0.4, 1.8], playful: [0.35, 1.5], sleepy: [2.5, 7] };   // seconds between glances

export class Life {
  constructor(rig) {
    this.rig = rig; this.mood = 'calm'; this.auto = true; this.t = 0; this.x = 0; this.act = null; this.gaze = null; this.attention = 0.75; this.mimic = 0; this.petted = 0; this.slow0 = -9;
    this.c = Object.fromEntries(CHANNELS.map((k) => [k, 0]));
    this.from = { yaw: 0, pitch: 0, tilt: 0 }; this.goal = { ...this.from }; this.t0 = 0; this.dur = 0.1; this.nextGlance = 1; this.nextAct = 3; this.nextBlink = 2; this.blink0 = -9; this.blinkLen = 0.16; this.nextShift = 4; this.stance = 0; this.phase = 0;
    this.body = new Spring(1.1); this.sway = new Spring(1.3); this.tail = new Spring(2.6, 0.35); this.fluff = new Spring(0.5); this.own = new Spring(3); this.lean = new Spring(2.2);
  }
  do(name, arg) { if (this.riding && name === 'hop') name = 'tilt'; if (ACTIONS[name]) { this.stay = false; this.left = this.last; this.leftAt = this.t; this.act = { name, t: 0, ...ACTIONS[name](this, arg) }; if (name === 'startle') this.nextGlance = this.t + 0.35; } }
  wake() { this.stay = false; }
  setMood(m) { if (HABITS[m]) { if (m !== 'sleepy') this.wake(); this.mood = m; this.onMood?.(m); this.nextAct = Math.min(this.nextAct, this.t + R(0.8, 2.5)); this.nextGlance = Math.min(this.nextGlance, this.t + 0.5); } }
  lookAt(yaw, pitch) { this.gaze = { yaw, pitch }; }                                // degrees from her point of view; null releases
  release() { this.gaze = null; this.held = null; }
  scritch() { this.scritchUntil = this.t + 0.9; if (this.act?.name !== 'scritch') this.do('scritch'); }
  nibble(aim) { this.bite = aim; if (this.act?.name !== 'nibble') this.do('nibble'); }
  slowBlink() { this.slow0 = this.t; }
  settle() { this.nextAct = Math.max(this.nextAct, this.t + 2.5); this.nextGlance = Math.min(this.nextGlance, this.t + 0.12); }   // stops to listen

  head(now) { const k = ease((now - this.t0) / this.dur), o = {}; for (const a in this.goal) o[a] = this.from[a] + (this.goal[a] - this.from[a]) * k; return o; }
  // Birds move the head in fast flicks and then hold it perfectly still.
  glance(g) {
    const h = this.head(this.t), d = Math.hypot(g.yaw - h.yaw, g.pitch - h.pitch, (g.tilt - h.tilt) * 0.6);
    this.from = h; this.goal = g; this.t0 = this.t; this.dur = (0.075 + d * 0.0016) * (this.mood === 'sleepy' ? 2 : 1);
    if (d > 35 && Math.random() < 0.55) this.nextBlink = this.t + 0.02;
  }
  think() {
    const [a, b] = HOLD[this.mood], h = this.goal, r = Math.random();
    let g;
    this.held = null;
    if (this.gaze && r < this.attention) {                                                    // watch with one eye, or now and then head on
      const side = this.direct ? 0 : this.chase ? this.side : Math.random() < 0.35 ? 0 : pick([-1, 1]); this.side = side; this.held = { ...this.gaze };
      g = { yaw: clamp(this.gaze.yaw + side * R(30, 48), -85, 85), pitch: clamp(this.gaze.pitch + R(-3, 3), -20, 25), tilt: side * R(-10, 4) };
    } else if (r < 0.5) g = { yaw: clamp(h.yaw + R(-14, 14), -80, 80), pitch: clamp(h.pitch + R(-6, 6), -14, 18), tilt: clamp(h.tilt + R(-7, 7), -14, 14) };
    else g = { yaw: clamp(R(-1, 1) * 72 - h.yaw * 0.25, -80, 80), pitch: R(-10, 14), tilt: R(-10, 10) };
    this.chase = false; this.glance(g); this.nextGlance = this.t + this.dur + R(a, b) * (Math.random() < 0.25 ? 0.35 : 1);
  }
  choose() {
    const h = HABITS[this.mood]; let r = Math.random() * Object.values(h).reduce((a, b) => a + b, 0);
    for (const k in h) if ((r -= h[k]) <= 0) return k === this.lastAct && k !== 'preen' ? 'tilt' : k;
    return 'tilt';
  }

  update(dt) {
    dt = Math.min(dt, 0.1); this.t += dt; const now = this.t, c = this.c, sleepy = this.mood === 'sleepy';
    for (const k in c) c[k] = 0;
    // action
    let a = {};
    if (this.act) {
      const act = this.act; act.t += dt;
      if (act.t >= act.T) { this.act = null; this.lastAct = act.name; this.nextAct = now + R(...PACE[this.mood]); this.nextGlance = Math.min(this.nextGlance, now + R(0.05, 0.6)); } else a = act.f(act.t);
      if (!this.act && act.name === 'nap') { this.nextAct = now + R(...PACE[this.mood]); this.lastAct = 'nap'; }
    } else if (this.auto && now > this.nextAct) { const n = this.later || this.choose(); this.later = null; this.do(n); }
    if (this.left) {                                                               // ease out of an interrupted action
      const k = 1 - ease((now - this.leftAt) / 0.28);
      if (k > 0) { a = { ...a }; for (const n in this.left) a[n] = (a[n] || 0) + this.left[n] * k; } else this.left = null;
    }
    this.last = a; this.legK = { L: a.legL || 0, R: a.legR || 0 };
    const head = clamp(a.head || 0, 0, 1);
    if (this.gaze && this.held && !this.chase && Math.hypot(this.gaze.yaw - this.held.yaw, this.gaze.pitch - this.held.pitch) > 6 && now > this.t0 + this.dur + 0.12) { this.chase = true; this.nextGlance = Math.min(this.nextGlance, now + R(0.04, 0.16)); }   // follows you in small flicks
    if (now > this.nextGlance) { if (head < 0.3) this.think(); else this.nextGlance = now + 0.3; }
    for (const k in a) if (k in c) c[k] += a[k];
    // head: glance layer gives way to the action
    const h = this.head(now), free = 1 - head;
    c.yaw += h.yaw * free; c.pitch += h.pitch * free; c.tilt += h.tilt * free + this.lean.to(this.mimic * free, dt);
    if (this.peek?.k > 0.001) for (const n of ['yaw', 'pitch', 'tilt']) c[n] += (this.peek[n] - c[n]) * this.peek.k;   // peeking at you from the edge
    // the body drifts after the head, slowly and only a little
    c.shake += this.body.to(clamp(c.yaw, -70, 70) * 0.13, dt);
    // weight moves from foot to foot
    if (now > this.nextShift) { this.stance = R(-1, 1); this.nextShift = now + R(4, 13); }
    const sw = this.sway.to(this.stance, dt); c.sway += 0.13 * sw; c.roll += 2 * sw; c.crouch -= 0.035 * Math.abs(sw);
    // breath: shallow and slightly uneven
    this.phase += dt * 6.283 * (sleepy ? 0.75 : 1.15) * (1 + 0.12 * Math.sin(now * 0.37));
    const br = 0.5 - 0.5 * Math.cos(this.phase + 0.35 * Math.sin(this.phase)); c.breath += 0.3 * br;
    // blink
    if (now > this.nextBlink) { this.blink0 = now; this.blinkLen = sleepy ? R(0.3, 0.7) : R(0.13, 0.19); this.nextBlink = now + (Math.random() < 0.15 ? 0.35 : R(2.5, 8) * (sleepy ? 0.6 : 1)); }
    const p = (now - this.blink0) / this.blinkLen, sb = bump(now - this.slow0, 0, 0.45, 0.8, 1.4), bl = Math.max(a.blink || 0, sb, p < 1 ? bump(p, 0, 0.35, 0.5, 1) : 0, sleepy ? 0.28 : 0);
    c.blinkL = Math.max(bl, 0.45 * this.petted); c.blinkR = Math.max(a.blink || 0, sb, (now - this.blink0 - 0.012) / this.blinkLen < 1 ? bump((now - this.blink0 - 0.012) / this.blinkLen, 0, 0.35, 0.5, 1) : 0, sleepy ? 0.28 : 0, 0.45 * this.petted);
    // feathers and tail follow
    c.fluff += this.fluff.to({ calm: 0.1, curious: 0.02, playful: 0.03, sleepy: 0.42 }[this.mood] + 0.34 * this.petted, dt);
    c.tail += 0.35 * br + this.tail.to(-c.lean * 0.5 + c.crouch * 14 - c.jump * 3, dt); c.tailYaw += -c.shake * 0.25;
    for (const k in this.extra) c[k] += this.extra[k];                              // from her feet: balance, climbing
    c.walk = this.x;
    this.rig.apply(c);
  }
}
