import * as T from 'three';
import { FOCAL, Track } from './handfit.js';
import { makeSolid } from './solid.js';
import { makeFeet } from './feet.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Your hand inside her scene: a see-through hand that copies yours, with real depth, and can touch her.
const ROOM = 0.09;           // how far you reach forward, from where your hand first appears, to touch her (metres)
const GAIN = 0.75;           // depth moves as much as sideways does
const SOFT = 0.0015;         // how far feathers give way, at most
const SCALE = 0.6, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = T.MathUtils.clamp, smooth = T.MathUtils.smoothstep;
const F = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const CHAIN = F.map((f, i) => (i ? ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'] : ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip']).map((j) => `${f}-${j}`));
const MARK = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];   // MediaPipe points along each finger

const tmpV = V();
const frame = (dir, ref, m = new T.Matrix4()) => { const z = dir.clone().normalize(), x = ref.clone().addScaledVector(z, -ref.dot(z)).normalize(); return new T.Quaternion().setFromRotationMatrix(m.makeBasis(x, V().crossVectors(z, x), z)); };
export const palm = (p) => { const along = p.mid.clone().sub(p.wrist), across = p.index.clone().sub(p.pinky); return { q: frame(along, across), across, normal: V().crossVectors(across, along) }; };

export async function loadHand(side) {
  const { scene: g } = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}hand/${side}.glb`); g.updateMatrixWorld(true); let mesh; const bone = {};
  g.traverse((o) => { if (o.isSkinnedMesh) mesh = o; if (o.isBone) bone[o.name] = o; });
  const at = (n) => bone[n].getWorldPosition(V()), rest = { pos: {}, q: {} }; for (const n in bone) { rest.pos[n] = at(n); rest.q[n] = bone[n].getWorldQuaternion(new T.Quaternion()); }
  const P = palm({ wrist: rest.pos.wrist, mid: rest.pos['middle-finger-phalanx-proximal'], index: rest.pos['index-finger-phalanx-proximal'], pinky: rest.pos['pinky-finger-phalanx-proximal'] }), inv = P.q.clone().invert();
  const bones = CHAIN.map((c, f) => c.map((n, i) => { const a = rest.pos[c[Math.min(i, c.length - 2)]], b = rest.pos[c[Math.min(i, c.length - 2) + 1]]; return { n, len: i ? rest.pos[n].distanceTo(rest.pos[c[i - 1]]) : 0, base: rest.pos[n].clone().sub(rest.pos.wrist).applyQuaternion(inv), fix: frame(b.clone().sub(a), f ? P.across : P.normal).invert().multiply(rest.q[n]) }; }));
  const into = { value: 0 }, mid = { value: V() };   // into: 1 when your arm points at the viewer
  { const a = mesh.geometry.attributes.position; let n = 0; for (let i = 0; i < a.count; i++) if (Math.abs(a.getY(i) - 0.04) < 0.008) { mid.value.add(tmpV.fromBufferAttribute(a, i)); n++; } mid.value.divideScalar(n || 1); }
  // the model is open at the wrist, so the arm is drawn in to a rounded end
  const close = (s) => { Object.assign(s.uniforms, { into, mid }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vArm; uniform vec3 mid;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat tn = clamp((position.y - 0.03) / 0.034, 0.0, 1.0); objectNormal = normalize(mix(objectNormal, vec3(0.0, 1.0, 0.0), tn * tn));').replace('#include <begin_vertex>', '#include <begin_vertex>\nvArm = position.y; float ta = clamp((position.y - 0.03) / 0.034, 0.0, 1.0); transformed.xz = mix(mid.xz, position.xz, sqrt(max(0.0, 1.0 - ta * ta))); transformed.y = min(position.y, 0.03) + 0.022 * ta;'); };
  const tint = (o) => { o.onBeforeCompile = (s) => { close(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vArm; uniform float into;').replace('#include <opaque_fragment>', 'float rimA = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.7);\ndiffuseColor.a = opacity * mix(0.34, 0.88, rimA) * max(1.0 - smoothstep(0.034, 0.064, vArm), into);\n#include <opaque_fragment>'); }; return o; };
  const front = new T.MeshPhysicalMaterial({ color: '#ffdcc8', roughness: 0.38, sheen: 0.5, transparent: true, depthWrite: false }); tint(front); mesh.material = front; mesh.renderOrder = 11; mesh.frustumCulled = false;
  const mask = new T.SkinnedMesh(mesh.geometry, new T.MeshBasicMaterial({ colorWrite: false})); mask.material.onBeforeCompile = (s) => { close(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vArm; uniform float into;').replace('void main() {', 'void main() { if (vArm > 0.06 + into) discard;'); };
  mask.bind(mesh.skeleton, mesh.bindMatrix); mask.position.copy(mesh.position); mask.quaternion.copy(mesh.quaternion); mask.scale.copy(mesh.scale); mask.frustumCulled = false; mask.renderOrder = 10; mesh.parent.add(mask);   // only the nearest surface of the hand shows
  mask.castShadow = true; mask.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); mask.customDepthMaterial.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard;'); };   // half a shadow, since you can see through it
  // points on the drawn skin, each tied to its bone, for touching her
  const skin = [], took = new Set(), gp = mesh.geometry.attributes, p = V(); for (let i = 0; i < gp.position.count; i++) { if (gp.position.getY(i) > 0.045) continue; mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld); const key = p.toArray().map((x) => Math.round(x / 0.006)).join(); if (took.has(key)) continue; let n = '', top = 0; for (let k = 0; k < 4; k++) { const w = gp.skinWeight.getComponent(i, k), b = mesh.skeleton.bones[gp.skinIndex.getComponent(i, k)].name; if (w > top && rest.pos[b]) { top = w; n = b; } } took.add(key); skin.push({ n, off: p.clone().sub(rest.pos[n]).applyQuaternion(rest.q[n].clone().invert()), at: V() }); }
  g.visible = false; return { into, skin, off: V(), was: V(), round: 0, track: new Track(), g, front, bone, rest, inv, bones, P, pos: {}, tips: F.map(() => V()), shown: 0, seenAt: -1e9, at: V(), vel: V(), pull: 0 };
}

// Turns 21 tracked points into bone directions, keeping the drawn hand's own finger lengths.
export function shape(h, m) {
  const P = palm({ wrist: m[0], mid: m[9], index: m[5], pinky: m[17] });
  const set = (n, pos, q) => { h.pos[n] = pos; h.q ||= {}; h.q[n] = q; };
  set('wrist', V(), P.q.clone().multiply(h.inv).multiply(h.rest.q.wrist));
  h.bones.forEach((c, f) => { const ref = f ? P.across : P.normal, mk = MARK[f], ds = f ? [null, null, [mk[0], mk[1]], [mk[1], mk[2]], [mk[2], mk[3]]] : [null, [1, 2], [2, 3], [3, 4]];
    c.forEach((b, i) => { b.pos = i === 0 || (f && i === 1) ? b.base.clone().applyQuaternion(P.q) : c[i - 1].pos.clone().addScaledVector(m[ds[i][1]].clone().sub(m[ds[i][0]]).normalize(), b.len); });
    c.forEach((b, i) => { const j = Math.min(i, c.length - 2); set(b.n, b.pos, frame(c[j + 1].pos.clone().sub(c[j].pos), ref).multiply(b.fix)); }); });
}
const tmpM = new T.Matrix4();
export function write(h, wrist, grow) {
  const S = V(grow, grow, grow), M = new T.Matrix4(); h.g.updateMatrixWorld(true);
  for (const n in h.pos) { const o = h.bone[n]; M.compose(h.pos[n].clone().multiplyScalar(grow).add(wrist), h.q[n], S).premultiply(tmpM.copy(o.parent.matrixWorld).invert()); M.decompose(o.position, o.quaternion, o.scale); }
}

export async function makeReach(stage, life, bird) {
  const hands = { left: await loadHand('left'), right: await loadHand('right') }, { camera, controls } = stage; for (const h of Object.values(hands)) stage.scene.add(h.g);
  const head = life.rig.bones.head.o, spine = life.rig.bones.spine.o; head.updateWorldMatrix(true, false); spine.updateWorldMatrix(true, false);
  const local = (b, x, y, z) => b.worldToLocal(V(x, y, z)), tipL = local(head, 0, 0.0615, 0.0405), skullL = local(head, 0, 0.081, 0.0135), bodyL = local(spine, 0, 0.041, 0.002);
  const beak = V(), skull = V(), body = V(), X = V(), Y = V(), Z = V(), tmp = V(), tmp2 = V(), feel = { state: '', near: 1, tip: null, gap: 1 };
  // feathers give way under your fingertips
  const list4 = () => ({ value: Array.from({ length: 10 }, () => new T.Vector4(0, 0, 0, 0)) }), press = list4(), inward = list4(), spot = { value: new T.Vector4(0, 0, 0, 0.01) }, dark = { value: 0 };
  const solid = makeSolid(bird, head, spine);
  const thick = (() => { const h = hands.right, d = h.skin.filter((k) => k.n === 'index-finger-phalanx-intermediate').map((k) => { const z = V(0, 0, 1).applyQuaternion(h.bones[1][2].fix.clone().invert()); return tmp.copy(k.off).addScaledVector(z, -k.off.dot(z)).length(); }); return clamp((d.reduce((a, b) => a + b, 0) / (d.length || 1)) * SCALE || 0.005, 0.0035, 0.0065); })();   // half the thickness of your drawn finger
  const feet = makeFeet(stage.scene, bird, life, solid, thick, camera);
  bird.traverse((o) => { if (!o.isMesh || !/mantle|down|wing/i.test(o.name)) return; const own = o.material, before = own.onBeforeCompile, key = own.customProgramCacheKey(), m = (o.material = own.clone()); m.customProgramCacheKey = () => 'press' + o.name + key;   // a clone forgets her own feather shading, so it is passed on
    m.onBeforeCompile = (s, r) => { before?.call(m, s, r); Object.assign(s.uniforms, { press, inward, spot, dark });
    // only the deepest fingertip counts at each spot, so several fingers never add up
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 press[10]; uniform vec4 inward[10];').replace('#include <project_vertex>', '#include <project_vertex>\nfloat most = 0.0; vec3 give = vec3(0.0); for (int i = 0; i < 10; i++) { float w = press[i].w * (1.0 - smoothstep(0.002, 0.008, length(mvPosition.xyz - press[i].xyz))); if (w > most) { most = w; give = inward[i].xyz * w; } }\nmvPosition.xyz += give;\ngl_Position = projectionMatrix * mvPosition;');
    // a soft shadow under the fingertip that closes in as it gets near: the eye reads depth from it
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 spot; uniform float dark;').replace('#include <opaque_fragment>', 'outgoingLight *= 1.0 - dark * (1.0 - smoothstep(spot.w * 0.25, spot.w, length(vViewPosition + spot.xyz)));\n#include <opaque_fragment>'); }; m.needsUpdate = true; });

  const api = {
    hands, feel, solid, feet, on: true, touchAt: 0.42,
    // Whatever the webcam can see lands on screen at the same spot; distance from the webcam becomes depth, flattening out far back.
    toScene({ x, y, z }, asp) { const deep = z - api.touchAt, d = deep > 0 ? 0.26 * Math.tanh((GAIN * deep) / 0.26) : GAIN * deep, half = Math.tan((camera.fov * Math.PI) / 360) * (camera.position.distanceTo(controls.target) - d); return controls.target.clone().addScaledVector(X, ((-2 * x * FOCAL) / z / asp) * half * camera.aspect).addScaledVector(Y, (((-2 * y * FOCAL) / z) + 0.12) * half).addScaledVector(Z, d); },
    toWebcam(q, asp) { const r = q.clone().sub(controls.target), d = r.dot(Z), z = api.touchAt + (d > 0 ? (0.26 * Math.atanh(Math.min(0.999, d / 0.26))) / GAIN : d / GAIN), half = Math.tan((camera.fov * Math.PI) / 360) * (camera.position.distanceTo(controls.target) - d); return { x: (-r.dot(X) / half / camera.aspect) * ((z * asp) / 2 / FOCAL), y: -(r.dot(Y) / half - 0.12) * (z / 2 / FOCAL), z }; },
    feed(list, asp, now, taken = now) {                                              // new tracking result, and when its picture was taken
      const used = new Set();
      for (const d of list || []) {
        if (!d.world) continue; let side = d.side; if (used.has(side)) side = side === 'left' ? 'right' : 'left';
        // keep the side it started with, unless the tracker disagrees for a while
        const fresh = now - hands[side].seenAt > 400, other = hands[side === 'left' ? 'right' : 'left'];
        if (list.length === 1 && fresh && now - other.seenAt < 250) { other.doubt = (other.doubt || 0) + 1; if (other.doubt < 8) side = side === 'left' ? 'right' : 'left'; else { other.seenAt = -1e9; other.doubt = 0; } } else hands[side].doubt = 0;
        used.add(side); const h = hands[side]; if (!h.track.feed(d, asp, taken, now)) continue; if (now - h.seenAt > 500) { h.pull = h.round = h.stuck = 0; h.placed = h.leave = false; if (now - (api.handAt || -1e9) > 1500) api.startAt = now; } h.seenAt = api.handAt = now; h.asp = asp; h.ready = true;
        if (now - api.startAt < 300) { const z = clamp(h.track.deep.x[0] - ROOM, 0.2, 0.55); api.touchAt += (z - api.touchAt) * (now === api.startAt ? 1 : 0.3); }   // everyone sits differently: she is always a short reach from where your hand starts
      }
    },
    update(dt, now) {
      head.updateWorldMatrix(true, false); spine.updateWorldMatrix(true, false); beak.copy(tipL).applyMatrix4(head.matrixWorld); solid.update(life.c.fluff * 0.0025); skull.copy(skullL).applyMatrix4(head.matrixWorld); body.copy(bodyL).applyMatrix4(spine.matrixWorld);
      camera.updateMatrixWorld(); camera.matrixWorld.extractBasis(X, Y, Z); let any = false, best = null; for (const p of press.value) p.w = 0; let shade = 1, under = null; let slot = 0;
      for (const h of Object.values(hands)) {
        h.real = api.on && now - h.seenAt < 280 && h.ready; const seen = h.real || feet.leaving === h; h.shown += ((seen && !h.leave ? 1 : 0) - h.shown) * (1 - Math.exp(-dt * (h.leave ? 14 : seen ? 9 : 6))); h.g.visible = h.shown > 0.02; h.front.opacity = h.shown; if (!h.g.visible || !h.ready) { h.on = false; continue; } any ||= seen;
        pose(h, dt); if (!seen) { h.on = false; continue; } h.on = true; if (feet.carrying === h) continue;   // the hand she stands on is her perch, not a touch
        // touch
        h.tips.forEach((t, i) => {
          const gap = t.distanceTo(beak), dHead = Math.max(solid.head.at(t) - solid.puff, t.distanceTo(skull) - 0.0165), dBody = Math.min(solid.body.at(t) - solid.puff, h.nearBody + 0.004), skin = solid.at(t);
          if (slot < 10) { const w = SOFT * (1 - smooth(skin, 0.002, 0.007)) * h.shown; if (w > 0) { solid.normal(t, tmp2).negate().transformDirection(camera.matrixWorldInverse); inward.value[slot].set(tmp2.x, tmp2.y, tmp2.z, 0); tmp2.copy(t).applyMatrix4(camera.matrixWorldInverse); press.value[slot].set(tmp2.x, tmp2.y, tmp2.z, w); } slot++; }
          if (skin < shade && i < 3) { shade = skin; under = t; }
          const c = { h, i, t, gap, dHead, dBody, skin: Math.min(skin, gap) }; if (!best || c.skin < best.skin) best = c; if (i === 1 || i === 2) { if (!feel.lead || feel.lead.frame !== now || gap < feel.lead.gap) feel.lead = { ...c, frame: now }; }
        });
      }
      dark.value = 0; if (under) { const dir = tmp2.copy(Z).multiplyScalar(-0.86).addScaledVector(Y, -0.5).normalize(); tmp.copy(under); let go = 0, d = 1; for (let i = 0; i < 24 && go < 0.11; i++) { d = solid.at(tmp); if (d < 0.0008) break; go += d; tmp.addScaledVector(dir, d); } if (d < 0.002) { tmp.applyMatrix4(camera.matrixWorldInverse); spot.value.set(tmp.x, tmp.y, tmp.z, 0.005 + 0.11 * go); dark.value = 0.5 * (1 - smooth(go, 0.01, 0.1)); } }
      // step back a little so there is room for your hand
      const want = any && feel.state !== 'x' ? 1.4 : 1, z0 = (api.zoom ||= 1); if (any || now - (api.lastAny || 0) > 1500) api.zoom += (want - z0) * (1 - Math.exp(-dt * 2.2)); if (any) api.lastAny = now; if (Math.abs(api.zoom - z0) > 1e-5) camera.position.sub(controls.target).multiplyScalar(api.zoom / z0).add(controls.target);
      feet.update(dt, Object.values(hands)); feel.near = feet.busy ? 0 : best ? best.skin : 1; feel.tip = best ? (feel.lead?.frame === now ? feel.lead.t : best.t) : null; react(best, dt, now);
    },
  };

  function pose(h, dt) {
    const P = (h.live = h.track.at(performance.now()));
    // webcam space to her scene: your right stays on the right, and reaching for the screen reaches towards her
    const dir = (i) => V().addScaledVector(X, P[0] - P[i * 3]).addScaledVector(Y, P[1] - P[i * 3 + 1]).addScaledVector(Z, P[i * 3 + 2] - P[2]), m = Array.from({ length: 21 }, (_, i) => dir(i));
    const [x, y, z] = P.subarray(24, 27);   // your index fingertip leads; the drawn hand is a little smaller than yours
    const wrist = api.toScene({ x, y, z }, h.asp); if (feet.carrying === h) wrist.add(feet.drift);
    shape(h, m); h.into.value = smooth(-tmp.copy(m[9]).normalize().dot(Z), 0.1, 0.5);
    const grow = SCALE, place = (o) => F.forEach((_, f) => h.tips[f].copy(h.bones[f].at(-1).pos).multiplyScalar(grow).add(o));
    wrist.addScaledVector(h.bones[1].at(-1).pos, -grow); place(wrist);
    // judging depth on a flat screen is hard, so near her beak or head the hand eases to the right distance
    const aim = (t, c, r, reach) => { const d = tmp2.copy(t).sub(c), side = Math.hypot(d.dot(X), d.dot(Y)), deep = d.dot(Z); return { w: (1 - smooth(side, r, r + 0.014)) * (1 - smooth(Math.abs(deep - reach), 0.03, 0.065)), by: reach - deep }; };
    let pull = { w: 0, by: 0 }; for (const f of [1, 2]) for (const a of [aim(h.tips[f], beak, 0.007, 0.004), aim(h.tips[f], skull, 0.013, 0.0165)]) if (a.w > pull.w && !feet.busy) pull = a;
    h.pull += (pull.w * pull.by * 0.8 - h.pull) * (1 - Math.exp(-dt * 8)); wrist.addScaledVector(Z, h.pull); place(wrist);
    // Your hand pulls the drawn one along in small steps. Wherever its skin meets hers it stops or slides, so it can never pass through.
    for (const k of h.skin) k.at.copy(k.off).applyQuaternion(h.q[k.n]).add(h.pos[k.n]).multiplyScalar(grow);
    const goal = X1.copy(wrist), at = h.off; if (!h.placed) { h.placed = true; h.clear = 0; at.copy(goal).addScaledVector(Z, 0.2); h.was.copy(goal); h.budget = 1; } else h.budget = h.was.distanceTo(goal) + at.distanceTo(goal) * (1 - Math.exp(-dt * 14)) + 0.0005; h.was.copy(goal);
    if (h.round > 0.001) { const z = tmp.copy(goal).addScaledVector(h.bones[1].at(-1).pos, grow).sub(body).dot(Z), side = z < -0.03 && tmp.copy(at).add(h.tip0 || at).sub(body).dot(Z) < -0.03 ? -0.07 : 0.07; goal.addScaledVector(Z, (side - z) * h.round); }
    if (feet.carrying === h) { at.copy(h.was); h.round = h.stuck = 0; } else for (let left = h.budget, n = 0; n < 60; n++) {
      const go = tmp.copy(goal).sub(at), d = go.length(), far = h.clear ?? 0, s = Math.min(d, left, Math.max(0.004, far * 0.9)); if (d > 1e-6) at.addScaledVector(go, s / d); left -= s; h.clear = settle(h, at); if (left <= 1e-5 || d - s < 1e-5) break;
    }
    const lag = tmp.copy(h.was).sub(at), side = Math.hypot(lag.dot(X), lag.dot(Y)); h.round += (smooth(side, 0.006, 0.025) - h.round) * (1 - Math.exp(-dt * 10));   // you crossed to her other side: go round her
    h.stuck = side > 0.025 ? (h.stuck || 0) + dt : 0; if (h.stuck > 0.4) h.leave = true; if (h.leave && h.shown < 0.06) { h.leave = h.placed = false; h.stuck = h.round = 0; }   // still caught on her: fade, and come back where your hand is
    h.tip0 = h.bones[1].at(-1).pos.clone().multiplyScalar(grow); h.nearBody = 1; for (const k of h.skin) h.nearBody = Math.min(h.nearBody, solid.body.at(tmp.copy(k.at).add(at)) - solid.puff);
    wrist.copy(at); place(wrist);
    h.vel.lerp(tmp.copy(h.tips[1]).sub(h.at).divideScalar(Math.max(dt, 1e-3)), 0.25); h.at.copy(h.tips[1]);
    write(h, wrist, grow);
  }

  // Moves the hand out of her, deepest point first. Returns how much room is left around it.
  const branch = (p) => Math.hypot(p.y + 0.0081, p.z) - 0.0072;                     // her perch is solid too
  const X1 = V(), q1 = V(), n1 = V();
  function settle(h, at) {
    let room = 0; for (let round = 0; round < 8; round++) { let low = 1, deep = null; for (const k of h.skin) { q1.copy(k.at).add(at); const d = Math.min(solid.at(q1), branch(q1)); if (d < low) { low = d; deep = k; } } room = low + SOFT; if (room >= -1e-4) break; q1.copy(deep.at).add(at); if (branch(q1) < solid.at(q1)) n1.set(0, q1.y + 0.0081, q1.z).normalize(); else solid.normal(q1, n1); at.addScaledVector(n1, Math.min(0.006, -room)); }
    return Math.max(0, room);
  }

  const turned = (a) => ((a * T.MathUtils.RAD2DEG - feet.yaw + 540) % 360) - 180;   // seen from how she stands
  // What touching means to her.
  function react(best, dt, now) {
    const was = feel.state, lead = feel.lead?.frame === now ? feel.lead : null; let s = '';
    if (best && life.act?.name !== 'startle') {
      const biting = was === 'nibble', petting = was === 'scritch'; let ahead = false;
      if (lead) { const d = tmp.copy(lead.t).sub(skull), r = d.length(), up = Math.asin(d.y / r) * T.MathUtils.RAD2DEG, round = Math.abs(turned(Math.atan2(d.x, d.z))); ahead = r < (biting ? 0.054 : 0.047) && round < (biting ? 85 : 75) && up > (biting ? -60 : -54) && up < (biting ? 14 : 6); }   // in front of her face, wherever she was looking
      if (ahead && !petting) s = 'nibble';
      else if (best.dHead < (petting ? 0.02 : 0.0105) && best.i > 0) s = 'scritch';
      else if (best.dBody < (was === 'stroke' ? 0.014 : 0.009)) s = 'stroke';
      else if (best.skin < 0.075) s = 'near';
    }
    if (feet.busy && s !== 'nibble' && s !== 'scritch') s = feet.mode === 'foot' ? 'foot' : feet.mode === 'fly' ? 'fly' : feet.mode === 'exit' ? (feet.phase === 'peek' ? 'peek' : 'away') : 'ride';
    if (s !== was) { feel.state = s; feel.since = now; if (s === 'nibble') life.wake(); api.onState?.(s, was); }
    if (s === 'nibble') life.nibble(aimAt(lead.t, dt)); else if (was === 'nibble') life.bite = null;
    if (s === 'scritch') life.scritch();
    if ((s === 'near' || s === 'stroke' || s === 'foot') && lead) { const d = tmp.copy(lead.t).sub(skull); life.lookAt(clamp(turned(Math.atan2(d.x, d.z)), -85, 85), clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)) * T.MathUtils.RAD2DEG, -20, 40)); } else if ((!s && ['near', 'stroke', 'foot'].includes(was)) || (s === 'ride' && was !== 'ride')) life.release();
    life.petted += ((s === 'stroke' ? 1 : 0) - life.petted) * (1 - Math.exp(-dt * 2.2));
    if (s === 'stroke' && best.h.vel.length() > 0.02 && now > (api.nextPurr || 0)) { api.nextPurr = now + 5000 + Math.random() * 5000; api.onStroke?.(); }
  }
  // Turns her head and leans until the beak is really on your finger.
  let aimed = null;
  function aimAt(t, dt) {
    const start = !life.bite; if (start) aimed = { yaw: life.c.yaw, pitch: life.c.pitch, lean: 0 };
    const a = tmp.copy(beak).sub(skull), b = tmp2.copy(t).sub(skull), D = T.MathUtils.RAD2DEG, k = 1 - Math.exp(-dt * 9), wrap = (x) => ((x + 540) % 360) - 180;
    aimed.yaw = clamp(aimed.yaw + wrap((Math.atan2(b.x, b.z) - Math.atan2(a.x, a.z)) * D) * k, -80, 80);
    aimed.pitch = clamp(aimed.pitch - (Math.atan2(b.y, Math.hypot(b.x, b.z)) - Math.atan2(a.y, Math.hypot(a.x, a.z))) * D * k, -35, 45);
    aimed.lean = clamp(aimed.lean + (b.length() - a.length() - 0.003) * 900 * k, -7, 22); return aimed;
  }
  return api;
}
