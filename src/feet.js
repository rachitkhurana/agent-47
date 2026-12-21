import * as T from 'three';
import { beat } from './life.js';

// Her feet. Touch one and she puts it on top of your finger; offer a finger at her lower belly and she steps up, one foot and then the other, and rides on it.
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), M = () => new T.Matrix4(), smooth = T.MathUtils.smoothstep, clamp = T.MathUtils.clamp, D = T.MathUtils.DEG2RAD, UP = V(0, 1, 0);
const REACH = 0.04, APART = 0.0085, STEP = 0.3, ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, wrap = (a) => ((a + 540) % 360) - 180;

export function makeFeet(scene, bird, life, solid, thick, camera) {
  const mount = new T.Group(); scene.add(mount); mount.attach(bird); mount.updateMatrixWorld(true);
  const B = life.rig.bones, root = B.root.o, hip = B.hip.o, root0 = root.matrixWorld.clone().invert(), hip0 = hip.matrixWorld.clone().invert();
  const feet = [['L', 1], ['R', -1]].map(([S, s]) => {
    const leg = B['leg' + S].o, foot = B['foot' + S].o; root.attach(foot); leg.matrixAutoUpdate = foot.matrixAutoUpdate = false;
    return { S, s, leg, foot, leg0: leg.matrixWorld.clone(), foot0: foot.matrixWorld.clone().premultiply(M().makeTranslation(-s * 0.012, 0, 0)), socket: V().setFromMatrixPosition(leg.matrixWorld), ankle: V().setFromMatrixPosition(foot.matrixWorld), rest: V(s * 0.012, 0, 0),
      on: 'perch', t: 1, u: null, pos: V(s * 0.012, 0, 0), q: new T.Quaternion(), from: { pos: V(), q: new T.Quaternion(), grip: 0 }, grip: 0, open: 0 };
  });
  const a = V(), b = V(), c = V(), d = V(), m = M(), m2 = M(), q = new T.Quaternion(), still = M(), P = { pos: V(), q: new T.Quaternion(), grip: 0 };
  const F = { top: V(), mid: V(), dir: V(1, 0, 0), pts: Array.from({ length: 9 }, () => V()), speed: 0, was: V(), yaw: 0 };       // your finger
  const api = { mode: 'perch', hand: null, feet, mount, yaw: 0, get busy() { return api.mode !== 'perch'; }, get carrying() { return ['climb', 'ride', 'down'].includes(api.mode) || (api.mode === 'exit' && exit.phase !== 'out') ? api.hand : null; }, get leaving() { return api.mode === 'exit' && exit.phase !== 'out' ? api.hand : null; }, drift: V(), get phase() { return api.mode === 'exit' ? exit.phase : ''; } };
  let exit = null, peek = 0; const skull = B.head.o.worldToLocal(V(0, 0.081, 0.0135)), CX = V(), CY = V(), CZ = V(), IN = V(0, 1, 0), vel = V();   // leaving the picture with you
  let since = 0, body = 0, wait = 0, hold = 0, low = 0, far = 0, gone = 0, active = 0, armed = true, first = null, flight = null, retap = 0, steep = 0; const at = V(), go = (mode) => { api.mode = mode; since = 0; };

  const step = (f, on) => { if (f.on === on && f.t < 1) return; f.from.pos.copy(f.pos); f.from.q.copy(f.q); f.from.grip = f.grip; f.on = on; f.t = 0; f.u = null; };
  function finger(h, dt) {
    const J = h.bones[1].slice(1).map((x) => a.copy(x.pos).multiplyScalar(0.6).add(h.off).clone()), L = J.slice(1).map((p, i) => p.distanceTo(J[i])), all = L.reduce((x, y) => x + y, 0);
    const along = (u, out) => { let s = u * all; for (let i = 0; i < L.length; i++) { if (s <= L[i] || i === L.length - 1) return out.copy(J[i]).lerp(J[i + 1], clamp(s / L[i], 0, 1)); s -= L[i]; } };
    F.along = along; F.all = all; F.pts.forEach((p, i) => along(i / 8, p)); along(0.6, F.mid); along(0.82, b); along(0.38, c); F.dir.lerp(b.sub(c).normalize(), 1 - Math.exp(-dt * 14)).normalize();
    vel.lerp(a.copy(F.mid).sub(F.was).divideScalar(Math.max(dt, 1e-3)), 1 - Math.exp(-dt * 10)); F.speed += (F.mid.distanceTo(F.was) / Math.max(dt, 1e-3) - F.speed) * (1 - Math.exp(-dt * 10)); F.was.copy(F.mid);
    if (Math.hypot(F.dir.x, F.dir.z) > 0.35) {                                      // she stands across your finger, turned towards you as far as it allows
      const y = -Math.atan2(F.dir.z, F.dir.x) / D, other = wrap(y + 180); const pickd = Math.abs(wrap(y - F.yaw)) < Math.abs(wrap(other - F.yaw)) ? [y, other] : [other, y]; F.yaw = wrap(Math.abs(pickd[0]) > Math.abs(pickd[1]) + 30 ? pickd[1] : pickd[0]);
    }
  }
  // where a foot belongs right now
  function anchor(f, out) {
    if (f.on !== 'finger') { still.copy(root.matrixWorld).multiply(root0); if (f.on === 'perch') still.premultiply(m.copy(mount.matrixWorld).invert()); out.pos.copy(f.rest).applyMatrix4(still); if (f.on === 'air') out.pos.y += 0.003; out.q.setFromRotationMatrix(m.extractRotation(still)); out.grip = 0; return out; }
    const both = feet[0].on === 'finger' && feet[1].on === 'finger' || api.carrying, line = d.copy(F.dir), side = Math.cos(F.yaw * D) * line.x - Math.sin(F.yaw * D) * line.z < 0 ? -1 : 1; line.multiplyScalar(side);   // towards her left
    let u = 0.6 + (side * f.s * APART) / F.all; if (!both) { let near = 1; for (let i = 3; i < 8; i++) { const g = F.pts[i].distanceTo(b.copy(f.rest).setX(f.rest.x + life.x * 0.01)); if (g < near) { near = g; u = i / 8; } } }
    f.u = f.u === null ? u : f.u + (u - f.u) * (1 - Math.exp(-now_ * 7)); F.along(f.u, a);          // shuffles along the finger, never jumps
    const up = c.copy(UP).addScaledVector(line, -line.y).normalize(); out.pos.copy(a).addScaledVector(up, thick);
    const turn = api.yaw + clamp(wrap(F.yaw - api.yaw), -35, 35), tilt = Math.atan2(line.y, Math.hypot(line.x, line.z)); out.q.setFromAxisAngle(UP, turn * D).multiply(q.setFromAxisAngle(b.set(0, 0, 1), clamp(tilt, -0.7, 0.7))); out.grip = 1; return out;
  }
  const extra = (life.extra = {}), want = {}, ease2 = (k, v, dt, r = 7) => { extra[k] = (extra[k] || 0) + (v - (extra[k] || 0)) * (1 - Math.exp(-dt * r)); };

  let now_ = 0;
  api.update = (dt, hands) => {
    now_ = dt; camera.matrixWorld.extractBasis(CX, CY, CZ);
    since += dt; wait -= dt; mount.updateMatrixWorld(true); root.updateMatrixWorld(true);
    // which hand, and where its finger is
    let h = api.hand; if (!h?.real) { if (h && api.busy) gone += dt; if (!api.busy) h = api.hand = null; } else gone = 0;
    if (!api.busy) { let best = 1; for (const x of hands) if (x.on) { const g = a.copy(x.tips[1]).distanceTo(b.set(life.x * 0.01, 0.01, 0.015)); if (g < best) { best = g; api.hand = x; } } if (api.hand !== h) F.was.copy(api.hand?.tips[1] || F.was); h = api.hand; }
    if (h?.on) finger(h, dt);
    // is it at a foot, or at her lower belly?
    let foot = null, gap = 1, belly = false; if (h?.on) F.pts.forEach((p, i) => { if (i < 3) return; for (const f of feet) { const g = p.distanceTo(b.set(f.rest.x + life.x * 0.01, 0.001, 0.006)) - thick; if (g < gap) { gap = g; foot = f; } } if (p.y > 0.009 && p.y < 0.038 && p.z > 0.004 && Math.abs(p.x - life.x * 0.01) < 0.03 && solid.body.at(p) - solid.puff - thick < 0.009) belly = true; });
    const atFoot = gap < 0.011 && !belly, free = !['startle', 'nibble', 'scritch', 'nap', 'flap', 'quiver', 'hop'].includes(life.act?.name) && !life.bite;

    if (api.mode === 'perch') {
      if (!armed && !belly && gap > 0.022) armed = true; hold = armed && wait < 0 && free && (atFoot || belly) && F.speed < 0.25 ? hold + dt : 0;
      if (hold > (belly ? 0.22 : 0.12)) { if (belly && F.mid.x) foot = feet[Math.abs(F.mid.x - feet[0].rest.x) < Math.abs(F.mid.x - feet[1].rest.x) ? 0 : 1]; first = foot; F.low = F.mid.y; low = 0; retap = 2 + Math.random() * 2; step(first, 'finger'); go('foot'); life.wake(); if (['preen', 'stretch', 'shoulders', 'ruffle'].includes(life.act?.name)) life.act.t = life.act.T; }
    } else if (api.mode === 'foot') {
      const reach = anchor(first, P).pos.distanceTo(b.copy(first.rest).setX(first.rest.x + life.x * 0.01)); F.low = Math.min(F.low, F.mid.y); low = (belly || F.mid.y - F.low > 0.009) && F.speed < 0.3 && first.t >= 1 ? low + dt : 0;
      if (reach > REACH || gone > 0.1 || life.act?.name === 'startle') { step(first, 'perch'); wait = 0.5; go('perch'); }
      else if (low > 0.45) { go('climb'); body = 0; F.yaw = Math.abs(F.yaw) > 90 ? wrap(F.yaw + 180) : F.yaw; }
      else if (!belly && since > retap && first.t >= 1) { step(first, 'finger'); retap = since + 2 + Math.random() * 3; }      // lifts it and puts it back on top, as if to say: mine goes here
    } else if (api.mode === 'climb') {
      body = Math.min(1, body + dt / 0.75); const second = feet[first === feet[0] ? 1 : 0]; if (body > 0.3 && second.on !== 'finger') step(second, 'finger'); if (body >= 1 && second.t >= 1) { far = 0; hold = 0; go('ride'); } if (gone > 0.2) leave();
    } else if (api.mode === 'ride') {
      const home = a.copy(F.mid).sub(b.set(0, 0, 0.012)).length(); far = Math.max(far, home); hold = far > 0.055 && home < 0.036 && F.speed < 0.15 ? hold + dt : 0; steep = Math.abs(F.dir.y) > 0.85 ? steep + dt : 0;
      const way = gone > 0.05 || steep > 0.5 ? wayOut() : null; api.drift.multiplyScalar(Math.exp(-dt * 6));
      if (way) { exit = { phase: 'peek', t: 0, hold: 0, way, v: clamp(vel.dot(way) * -1, 0.14, 0.5) }; go('exit'); } else if (gone > 0.2 || steep > 0.5) leave(); else if (hold > 0.45) { go('down'); step(first, 'perch'); }
    } else if (api.mode === 'down') {
      body = Math.max(0, body - dt / 0.75); const second = feet[first === feet[0] ? 1 : 0]; if (body < 0.6 && second.on !== 'perch') step(second, 'perch'); if (body <= 0 && second.t >= 1) land();
    } else if (api.mode === 'exit') {
      exit.t += dt; const headIn = inside(b.copy(skull).applyMatrix4(B.head.o.matrixWorld), exit.way), bodyIn = inside(b.copy(mount.position).addScaledVector(UP, 0.045), exit.way);
      if (exit.phase === 'peek') {                                                 // only her face is left in the picture, and she takes her time
        const bar = exit.way === CY ? -a.copy(mount.position).sub(camera.position).dot(CZ) * Math.tan((camera.fov * Math.PI) / 360) * 0.17 : 0, goal = bar + 0.017 - 0.013 * ease((exit.hold - 0.5) / 1.4) + 0.002 * Math.sin(exit.t * 3), v = clamp((headIn - goal) * 5, -0.15, exit.v); api.drift.addScaledVector(exit.way, -v * dt); if (headIn < goal + 0.005) exit.hold += dt; if (gone === 0) go('ride'); else if (exit.hold > 1.9 || exit.t > 6) exit.phase = 'duck';
      } else if (exit.phase === 'duck') { exit.v += dt * 0.9; api.drift.addScaledVector(exit.way, -exit.v * dt); if (headIn < -0.035 && (bodyIn < -0.055 || exit.way === CY)) { exit.phase = 'out'; exit.t = 0; } }
      else if (exit.t > 0.95) { const side = exit.way === CY ? 0 : exit.way.dot(CX); leave(); flight.T = 1.05; flight.high = 0.04; flight.yaw = Math.atan2(CZ.x, CZ.z) / D + side * 48; flight.back = true; api.drift.set(0, 0, 0); }
    } else if (api.mode === 'fly') {
      flight.t += dt; if (flight.t >= flight.T) land();
    }
    function leave() { flight = { t: 0, T: 0.42 + mount.position.length() * 1.6, from: mount.position.clone(), yaw: api.yaw }; for (const f of feet) step(f, 'air'); go('fly'); }
    // how far a point is inside the picture, from the edge she leaves by
    function inside(p, way) { const r = c.copy(p).sub(camera.position), half = -r.dot(CZ) * Math.tan((camera.fov * Math.PI) / 360); return way === CY ? half + r.dot(CY) : half * camera.aspect + r.dot(way); }
    function wayOut() {                                                             // the edge your hand went out by, or none if it was lost in the middle
      const soon = d.copy(mount.position).addScaledVector(UP, 0.04).addScaledVector(vel, 0.25).sub(camera.position), half = -soon.dot(CZ) * Math.tan((camera.fov * Math.PI) / 360), x = soon.dot(CX) / half / camera.aspect, y = soon.dot(CY) / half;
      if (Math.abs(x) > 0.5 && Math.abs(x) - 0.5 > -y - 0.35) return x > 0 ? CX.clone().negate() : CX.clone(); return y < -0.35 ? CY : null;
    }
    function land() { if (flight?.back) { flight.back = false; api.onBack?.(); } for (const f of feet) if (f.on === 'air') f.on = 'perch'; body = 0; armed = false; wait = 1.2; api.hand = null; at.set(0, 0, 0); gone = steep = 0; go('perch'); }

    // her body
    const e = ease(body), w = life.x * 0.01; if (api.mode === 'fly') { const k = ease(flight.t / flight.T); at.copy(flight.from).multiplyScalar(1 - k); at.y += (flight.high || 0.022) * Math.sin(Math.PI * k); mount.position.copy(at); api.yaw = flight.yaw * (1 - smooth(flight.t / flight.T, 0.55, 1)); }
    else if (api.carrying || api.mode === 'exit') {
      api.yaw += wrap(F.yaw * e - api.yaw) * (1 - Math.exp(-dt * (api.mode === 'ride' ? 6 : 12))); c.copy(F.mid).addScaledVector(UP, thick); c.x -= w * Math.cos(api.yaw * D); c.z += w * Math.sin(api.yaw * D); c.multiplyScalar(e); c.y += 0.006 * Math.sin(Math.PI * e);
      if (api.mode === 'ride' || api.mode === 'exit') at.lerp(c, 1 - Math.exp(-dt * 24)); else at.lerp(c, 1 - Math.exp(-dt * 40)); mount.position.copy(at);
    } else { mount.position.set(0, 0, 0); api.yaw = 0; }
    mount.rotation.y = api.yaw * D; life.turn = api.yaw; life.riding = api.mode !== 'perch'; mount.updateMatrixWorld(true);
    // near the edge she leans back into the picture, whichever way she is turned, and keeps her eyes on you
    const mid = b.copy(mount.position).addScaledVector(UP, 0.045); let edge = 1; if (api.mode === 'exit') { IN.copy(exit.way); edge = exit.phase === 'out' ? 1 : 0; } else if (api.mode === 'ride') { const r = inside(mid, CX.clone().negate()), l = inside(mid, CX), low = inside(mid, CY) + 0.02; edge = Math.min(r, l, low); IN.copy(edge === low ? CY : edge === l ? CX : b.copy(CX).negate()); }
    peek += (1 - smooth(edge, 0.01, 0.06) - peek) * (1 - Math.exp(-dt * 7)); const s0 = Math.sin(api.yaw * D), c0 = Math.cos(api.yaw * D), inX = IN.x * c0 - IN.z * s0, inZ = IN.x * s0 + IN.z * c0, flat = Math.abs(IN.y) > 0.7 ? 0 : 1;
    b.copy(skull).applyMatrix4(B.head.o.matrixWorld); const look = c.copy(camera.position).sub(b), wink = api.mode === 'exit' ? 5 * Math.sin(exit.t * 3.1) : 0; life.peek = { k: peek, yaw: clamp(wrap(Math.atan2(look.x, look.z) / D - api.yaw), -85, 85), pitch: clamp(-Math.atan2(look.y, Math.hypot(look.x, look.z)) / D, -25, 25), tilt: flat ? 24 * inX + wink : 12 * Math.sin(since * 2.2) };
    // weight goes to the foot she stands on; wings open when you move fast
    const lift = api.mode === 'foot' ? -first.s : 0, flap = api.mode === 'fly' ? bumpy(flight.t / flight.T) : 0, wob = api.mode === 'ride' ? smooth(F.speed, 0.18, 0.7) : 0, climb = api.mode === 'climb' || api.mode === 'down' ? Math.sin(Math.PI * body) : 0;
    ease2('sway', lift * 0.3, dt); ease2('roll', lift * 3 + 27 * peek * flat * inX, dt); ease2('lean', (api.mode === 'foot' ? 5 : 0) + climb * 14 + wob * 6 + 24 * peek * flat * inZ + (flight?.back ? 14 * flap : 0), dt, 9); ease2('tail', -climb * 5 + wob * 8, dt); ease2('crouch', -0.12 * climb - 0.1 * wob, dt); ease2('spread', 0.3 * wob + 0.16 * climb + 0.9 * flap, dt, 16); { const w = beat(since * 12, -25, 50, 0.65, -24); extra.lift = flap * w.lift + wob * 12 * extra.spread; extra.fold = flap * w.fold; extra.twist = flap * w.twist; extra.spreadL = extra.spreadR = flap * w.spread; }

    // and her legs
    active += ((api.busy || feet.some((f) => f.t < 1) ? 1 : 0) - active) * (1 - Math.exp(-dt * 10)); root.updateMatrixWorld(true); still.copy(root.matrixWorld).multiply(root0); const S = a, A = b, hipNow = m2.copy(hip.matrixWorld).multiply(hip0), rootNow = M().copy(still), toRoot = M().copy(root.matrixWorld).invert();
    for (const f of feet) {
      f.t = Math.min(1, f.t + dt / (f.on === 'air' ? 0.16 : STEP)); anchor(f, P); const k = ease(f.t), arc = Math.sin(Math.PI * k);
      f.pos.copy(f.from.pos).lerp(P.pos, k); f.pos.y += arc * (f.on === 'air' ? 0 : 0.009); f.pos.z -= arc * (api.mode === 'foot' ? 0.004 : 0); f.q.copy(f.from.q).slerp(P.q, k); f.grip = f.from.grip + (P.grip - f.from.grip) * k; f.open = f.on === 'air' ? 0.8 : arc;
      if (f.t >= 1) { f.pos.copy(P.pos); f.q.copy(P.q); }
      const lk = life.legK?.[f.S] || 0; if (lk) { f.pos.z -= 0.015 * lk; f.pos.y += 0.006 * lk; f.grip *= 1 - lk; f.open = Math.max(f.open, 0.9 * lk); }   // that leg stretches back with the wing
      const W = M().compose(f.pos, f.q, V(1, 1, 1)); f.foot.matrix.copy(toRoot).multiply(W).multiply(f.foot0); f.foot.matrixWorldNeedsUpdate = true;
      for (const n of [1, 2, 3, 4]) { const front = n === 2 || n === 3 ? 1 : -1, t = B['toe' + n + f.S]; q.setFromAxisAngle(V(1, 0, 0), front * D * (f.grip * 24 - f.open * 26)); t.o.quaternion.copy(t.w).invert().premultiply(t.q0).multiply(q).multiply(t.w); }
      // the leg reaches from under her feathers to wherever the foot is
      A.copy(f.ankle).sub(f.rest).applyQuaternion(f.q).add(f.pos); S.copy(f.socket).applyMatrix4(rootNow).lerp(c.copy(f.socket).setY(f.socket.y + 0.003 * active).applyMatrix4(hipNow), active);
      const was = d.copy(f.ankle).sub(f.socket), long = was.length(), now = c.copy(A).sub(S), len = now.length(); was.normalize(); now.normalize(); const turn = new T.Quaternion().setFromUnitVectors(was, now), r = len / long, n = was, s = r - 1;
      const G = M().set(1 + s * n.x * n.x, s * n.x * n.y, s * n.x * n.z, 0, s * n.y * n.x, 1 + s * n.y * n.y, s * n.y * n.z, 0, s * n.z * n.x, s * n.z * n.y, 1 + s * n.z * n.z, 0, 0, 0, 0, 1);
      f.stretch = r; f.leg.matrix.copy(toRoot).multiply(M().compose(S, turn, V(1, 1, 1))).multiply(G).multiply(M().makeTranslation(-f.socket.x, -f.socket.y, -f.socket.z)).multiply(f.leg0); f.leg.matrixWorldNeedsUpdate = true;
    }
  };
  const bumpy = (x) => smooth(x, 0, 0.15) * (1 - smooth(x, 0.8, 1)); api.finger = F; return api;
}
