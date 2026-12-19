import * as T from 'three';

// Her real shape as a solid: how far any point is from her skin, negative inside. One field for the head, which turns, and one for the body.
const S = 0.002, PAD = 3, HEADISH = { head: 1, 'eye.L': 1, 'eye.R': 1, eyeL: 1, eyeR: 1, lower_beak: 1, upper_beak: 1, neck3: 0.7, neck2: 0.4, neck1: 0.15 };

export function makeSolid(bird, headBone, bodyBone) {
  bird.updateMatrixWorld(true); const P = [], Nn = [], W = [], v = new T.Vector3(), n3 = new T.Matrix3(), box = new T.Box3();
  bird.traverse((o) => {
    if (!o.isSkinnedMesh || !/mantle|wing|tail|beak|cere|eye/i.test(o.name)) return;
    const g = o.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, nr = g.attributes.normal, h = o.skeleton.bones.map((b) => HEADISH[b.name] || 0); n3.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < g.attributes.position.count; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); box.expandByPoint(v); let w = 0; for (let k = 0; k < 4; k++) w += sw.getComponent(i, k) * h[si.getComponent(i, k)]; W.push(w); v.fromBufferAttribute(nr, i).applyMatrix3(n3).normalize(); Nn.push(v.x, v.y, v.z); }
  });
  const o = box.min.clone().subScalar(PAD * S), D = box.max.clone().sub(o).divideScalar(S).toArray().map((x) => Math.ceil(x) + PAD + 1), [nx, ny, nz] = D, N = nx * ny * nz, id = (x, y, z) => x + nx * (y + ny * z);
  const near = (seeds, at) => {                                                     // nearest seed for every cell, by sweeping there and back
    const best = new Int32Array(N).fill(-1), dist = new Float32Array(N).fill(1e9), off = []; for (let z = -1; z < 1; z++) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) if (id(x, y, z) < 0) off.push([x, y, z]);
    const try_ = (c, x, y, z, s) => { const d = Math.hypot(o.x + x * S - at[s * 3], o.y + y * S - at[s * 3 + 1], o.z + z * S - at[s * 3 + 2]); if (d < dist[c]) { dist[c] = d; best[c] = s; } };
    for (const s of seeds) { const x = Math.round((at[s * 3] - o.x) / S), y = Math.round((at[s * 3 + 1] - o.y) / S), z = Math.round((at[s * 3 + 2] - o.z) / S); try_(id(x, y, z), x, y, z, s); }
    for (let pass = 0; pass < 4; pass++) { const f = pass % 2 ? -1 : 1; for (let k = 0; k < N; k++) { const c = f > 0 ? k : N - 1 - k, x = c % nx, y = ((c / nx) | 0) % ny, z = (c / (nx * ny)) | 0; for (const [a, b, e] of off) { const X = x + a * f, Y = y + b * f, Z = z + e * f; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; const s = best[id(X, Y, Z)]; if (s >= 0) try_(c, x, y, z, s); } } }
    return { best, dist };
  };
  const all = near(W.keys(), P), wall = new Uint8Array(N), air = new Uint8Array(N); for (let i = 0; i < W.length; i++) wall[id(Math.round((P[i * 3] - o.x) / S), Math.round((P[i * 3 + 1] - o.y) / S), Math.round((P[i * 3 + 2] - o.z) / S))] = 1;
  const todo = [0]; air[0] = 1; while (todo.length) { const c = todo.pop(), x = c % nx, y = ((c / nx) | 0) % ny, z = (c / (nx * ny)) | 0; for (const [a, b, e] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + a, Y = y + b, Z = z + e; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; const i = id(X, Y, Z); if (!air[i] && !wall[i]) { air[i] = 1; todo.push(i); } } }
  const inside = (c) => { if (air[c]) return false; if (!wall[c]) return true; const s = all.best[c] * 3, x = c % nx, y = ((c / nx) | 0) % ny, z = (c / (nx * ny)) | 0; return (o.x + x * S - P[s]) * Nn[s] + (o.y + y * S - P[s + 1]) * Nn[s + 1] + (o.z + z * S - P[s + 2]) * Nn[s + 2] < 0; };
  const full = new Uint8Array(N); let cells = 0; for (let c = 0; c < N; c++) if (inside(c)) { full[c] = 1; if (!wall[c]) cells++; }

  const part = (mine, bone) => {
    const at = P.slice(), seeds = []; for (let i = 0; i < W.length; i++) if (mine(W[i])) seeds.push(i);
    const own = (c) => full[c] && mine(W[all.best[c]]); for (let c = nx * ny; c < N - nx * ny; c++) if (own(c)) for (const j of [1, -1, nx, -nx, nx * ny, -nx * ny]) if (full[c + j] && !own(c + j)) { seeds.push(at.length / 3); at.push(o.x + (c % nx) * S, o.y + (((c / nx) | 0) % ny) * S, o.z + ((c / (nx * ny)) | 0) * S); break; }   // where the neck is cut
    const { dist } = near(seeds, at); for (let c = 0; c < N; c++) if (own(c)) dist[c] = -dist[c];
    const rest = bone.matrixWorld.clone(), to = new T.Matrix4(), q = new T.Vector3(), g = new T.Vector3(), lim = D.map((d) => d - 1.001);
    const ox = o.x, oy = o.y, oz = o.z, [lx, ly, lz] = lim, nxy = nx * ny, hold = (u, l) => (u < 0 ? 0 : u > l ? l : u);
    const read = (x, y, z) => {                                                     // blends the eight cells around a point
      const ux = (x - ox) / S, uy = (y - oy) / S, uz = (z - oz) / S, cx = hold(ux, lx), cy = hold(uy, ly), cz = hold(uz, lz), X = cx | 0, Y = cy | 0, Z = cz | 0, a = cx - X, b = cy - Y, e = cz - Z, i = X + nx * Y + nxy * Z, j = i + nxy;
      const m = (dist[i] * (1 - a) + dist[i + 1] * a) * (1 - b) + (dist[i + nx] * (1 - a) + dist[i + nx + 1] * a) * b, n = (dist[j] * (1 - a) + dist[j + 1] * a) * (1 - b) + (dist[j + nx] * (1 - a) + dist[j + nx + 1] * a) * b, far = (ux - cx) ** 2 + (uy - cy) ** 2 + (uz - cz) ** 2;
      return m * (1 - e) + n * e + (far ? Math.sqrt(far) * S : 0);
    };
    return {
      update() { to.copy(bone.matrixWorld).invert().premultiply(rest); },
      at(p) { q.copy(p).applyMatrix4(to); return read(q.x, q.y, q.z); },
      normal(p, out) { q.copy(p).applyMatrix4(to); const e = S; g.set(read(q.x + e, q.y, q.z) - read(q.x - e, q.y, q.z), read(q.x, q.y + e, q.z) - read(q.x, q.y - e, q.z), read(q.x, q.y, q.z + e) - read(q.x, q.y, q.z - e)); return out.copy(g).transformDirection(inv.copy(to).invert()); },
    };
  };
  const inv = new T.Matrix4(), head = part((w) => w > 0.35, headBone), body = part((w) => w < 0.65, bodyBone);
  return { head, body, cells, puff: 0,                                             // puff: how far her feathers stand out right now
    update(puff) { this.puff = puff; head.update(); body.update(); },
    at(p) { return Math.min(head.at(p), body.at(p)) - this.puff; },
    normal(p, out) { return (head.at(p) < body.at(p) ? head : body).normal(p, out); } };
}
