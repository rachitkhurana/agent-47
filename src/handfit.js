// Fits a hand with fixed bone lengths to the 21 points in the picture. Bones cannot stretch, so a finger that looks short must be pointing at the camera: that is where the depth comes from.
const PALM = [0, 1, 5, 9, 13, 17], LINKS = [];
for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) LINKS.push([PALM[i], PALM[j]]);
for (const s of [1, 5, 9, 13, 17]) for (let i = 0; i < 3; i++) LINKS.push([s + i, s + i + 1]);
const N = 63, H = new Float64Array(N * N), g = new Float64Array(N), L = new Float64Array(N * N);
export const FOCAL = 1.25;                                                          // webcam focal length in picture heights; a typical laptop camera
export const lengths = (rest) => LINKS.map(([a, b]) => Math.hypot(rest[a][0] - rest[b][0], rest[a][1] - rest[b][1], rest[a][2] - rest[b][2]));

function solve(d) {                                                                 // Cholesky, in place
  for (let i = 0; i < N; i++) for (let j = 0; j <= i; j++) { let s = H[i * N + j] + (i === j ? d : 0); for (let k = 0; k < j; k++) s -= L[i * N + k] * L[j * N + k]; if (i === j) { if (s <= 0) return false; L[i * N + i] = Math.sqrt(s); } else L[i * N + j] = s / L[j * N + j]; }
  for (let i = 0; i < N; i++) { let s = g[i]; for (let k = 0; k < i; k++) s -= L[i * N + k] * g[k]; g[i] = s / L[i * N + i]; }
  for (let i = N - 1; i >= 0; i--) { let s = g[i]; for (let k = i + 1; k < N; k++) s -= L[k * N + i] * g[k]; g[i] = s / L[i * N + i]; }
  return true;
}
export const TUNE = { point: 0.004, bone: 0.0015, guess: 0.018, flat: 1 };   // how far each kind of evidence may be off, in metres
// pts: 21 picture points. world: the tracker's own 3D guess, trusted only a little. from: where to start. len: bone lengths in metres.
export function fit(pts, world, asp, from, len, rounds = 8, o = TUNE) {
  const X = Float64Array.from(from), WP = 1 / o.point, WB = 1 / o.bone, WW = 1 / o.guess; let cost = 0, damp = 1;
  const add = (idx, J, r) => { for (let a = 0; a < idx.length; a++) { g[idx[a]] -= J[a] * r; for (let b = 0; b < idx.length; b++) H[idx[a] * N + idx[b]] += J[a] * J[b]; } cost += r * r; };
  for (let it = 0; it < rounds; it++) {
    H.fill(0); g.fill(0); cost = 0;
    for (let i = 0; i < 21; i++) {
      const k = i * 3, x = X[k], y = X[k + 1], z = Math.max(0.08, X[k + 2]), u = ((pts[i * 2] - 0.5) * asp) / FOCAL, v = (pts[i * 2 + 1] - 0.5) / FOCAL;
      add([k, k + 2], [WP, -u * WP], (x - u * z) * WP); add([k + 1, k + 2], [WP, -v * WP], (y - v * z) * WP);
      if (i) for (let c = 0; c < 3; c++) { const w = c === 2 ? WW : WW * o.flat; add([k + c, c], [w, -w], (X[k + c] - X[c] - (world[k + c] - world[c])) * w); }
    }
    LINKS.forEach(([a, b], n) => { const d = [0, 1, 2].map((c) => X[a * 3 + c] - X[b * 3 + c]), l = Math.hypot(...d) || 1e-6, J = d.map((q) => (q / l) * WB); add([a * 3, a * 3 + 1, a * 3 + 2, b * 3, b * 3 + 1, b * 3 + 2], [...J, ...J.map((q) => -q)], (l - len[n]) * WB); });
    if (!solve(damp)) { damp *= 20; continue; }
    let step = 0; for (let i = 0; i < N; i++) { const s = Math.max(-0.06, Math.min(0.06, g[i])); X[i] += s; step = Math.max(step, Math.abs(s)); } if (step < 2e-4) break;
  }
  return { X, cost };
}

// Bone lengths as the tracker measures them, which is not quite where anatomy puts the joints. They drift towards your own hand whenever it is open and facing the camera.
const USUAL = [0.0438, 0.1008, 0.096, 0.0965, 0.0874, 0.0695, 0.0744, 0.0815, 0.0813, 0.0246, 0.0425, 0.0619, 0.019, 0.0401, 0.0234, 0.0311, 0.0284, 0.0251, 0.0301, 0.0237, 0.0299, 0.0436, 0.0273, 0.0347, 0.0337, 0.0253, 0.0275, 0.0237, 0.0243, 0.0218];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function start(pts, w, asp) {                                                       // rough distance from how wide the palm looks
  const u = (i) => ((pts[i * 2] - 0.5) * asp) / FOCAL, v = (i) => (pts[i * 2 + 1] - 0.5) / FOCAL; let seen = 0, real = 0;
  for (const [i, j] of [[0, 5], [0, 17], [5, 17], [0, 9]]) { seen += Math.hypot(u(i) - u(j), v(i) - v(j)); real += Math.hypot(w[i * 3] - w[j * 3], w[i * 3 + 1] - w[j * 3 + 1]); }
  const z = clamp(real / Math.max(1e-4, seen), 0.12, 1.2), X = []; for (let i = 0; i < 21; i++) { const q = Math.max(0.08, z + w[i * 3 + 2]); X.push(u(i) * q, v(i) * q, q); } return X;
}
// Steady when you hold still, quick when you move. `trust` is the speed above which movement is believed and carried forward.
export const FEEL = { flat: [2, 40, 0.15], deep: [2, 40, 0.06], shape: [2, 8, 0.25], ahead: 0.14, ease: 0.04 };   // chosen by tools/track-tune.mjs
class Steady {
  constructor(n, [min, beta, trust]) { Object.assign(this, { n, min, beta, trust, v: new Float64Array(n), x: null, y: null, f: min, sure: 0 }); }
  to(y, dt) {
    if (!this.x) { this.x = Float64Array.from(y); this.y = this.x.slice(); return; } const a = (f) => 1 / (1 + 1 / (6.283 * f * dt)), k = a(2.2), m = this.n / 3; let s = 0;
    for (let i = 0; i < this.n; i++) { this.v[i] += ((y[i] - this.y[i]) / dt - this.v[i]) * k; this.y[i] = y[i]; s += this.v[i] ** 2; }
    s = Math.sqrt(s / m); const sure = (s * s) / (s * s + this.trust ** 2); this.sure = sure; this.f = this.min + this.beta * s * sure; const g = a(this.f); for (let i = 0; i < this.n; i++) this.x[i] += (y[i] - this.x[i]) * g;
  }
  at(i, late) { return this.x[i] + this.v[i] * this.sure * Math.min(FEEL.ahead, late + 0.7 * Math.min(0.06, 0.16 / this.f)); }
}
export class Track {
  constructor(len = USUAL) { this.len = Float64Array.from(len); this.seenAt = -1e9; this.taken = 0; }
  // one tracking result, when its picture was taken, and the time now
  feed(d, asp, taken, now) {
    const w = d.world, e = (i, j) => Math.hypot(w[i * 3] - w[j * 3], w[i * 3 + 1] - w[j * 3 + 1], w[i * 3 + 2] - w[j * 3 + 2]), ax = w[15] - w[51], ay = w[16] - w[52], az = w[17] - w[53], bx = w[27] - w[0], by = w[28] - w[1], bz = w[29] - w[2], n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
    if (Math.abs(n[2]) / Math.hypot(...n) > 0.85 && e(0, 12) > 1.7 * e(0, 9)) LINKS.forEach(([i, j], k) => { this.len[k] = clamp(this.len[k] + (e(i, j) - this.len[k]) * 0.02, USUAL[k] * 0.8, USUAL[k] * 1.25); });
    const { X } = fit(d.pts, w, asp, start(d.pts, w, asp), this.len, 12); if (!X.every(Number.isFinite) || X[26] < 0.06 || X[26] > 2) return false;
    if (now - this.seenAt > 500) { this.flat = new Steady(3, FEEL.flat); this.deep = new Steady(3, FEEL.deep); this.shape = new Steady(60, FEEL.shape); this.taken = taken - 33; this.isNew = true; }
    const dt = clamp((taken - this.taken) / 1000, 0.012, 0.2); this.taken = taken; this.seenAt = now;
    // where it is in the picture is precise, how far away is not, so they are steadied apart, at the middle of the palm
    const c = [0, 1, 2].map((i) => (X[i] + X[15 + i] + X[27 + i] + X[51 + i]) / 4), rel = new Float64Array(60); for (let i = 1; i < 21; i++) for (let k = 0; k < 3; k++) rel[i * 3 - 3 + k] = X[i * 3 + k] - X[k];
    this.flat.to([c[0] / c[2], c[1] / c[2], 0], dt); this.deep.to([c[2], 0, 0], dt); this.shape.to(rel, dt); return true;
  }
  // all 21 points in webcam metres, carried forward to this moment
  at(now) {
    const late = clamp((now - this.taken) / 1000, 0, 0.12) + FEEL.ease, z = this.deep.at(0, late), out = new Float64Array(63), s = (i, k) => (i ? this.shape.at(i * 3 - 3 + k, late) : 0);
    const o = [this.flat.at(0, late) * z, this.flat.at(1, late) * z, z].map((x, k) => x - (s(5, k) + s(9, k) + s(17, k)) / 4); for (let i = 0; i < 21; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = o[k] + s(i, k);
    if (this.isNew || !this.out) { this.isNew = false; this.out = out; } else { const g = 1 - Math.exp(-clamp((now - this.outAt) / 1000, 0, 0.1) / FEEL.ease); for (let i = 0; i < 63; i++) this.out[i] += (out[i] - this.out[i]) * g; }   // glides between camera pictures
    this.outAt = now; return this.out;
  }
}
