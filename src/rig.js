import * as T from 'three';
import { makeFeathers } from './feathers.js';

// Drives the skeleton and shape keys from named channels (degrees or cm), so any mix of movements blends.
const clamp = T.MathUtils.clamp, SWEEP = 20, FORE = 10, HANDSW = 6;   // degrees the open wing is swept back
const D = Math.PI / 180, AX = { x: new T.Vector3(1, 0, 0), y: new T.Vector3(0, 0, -1), z: new T.Vector3(0, 1, 0) }; // Blender axes
const FOLD = -70;   // degrees at fold 1
const NECK = [['neck1', 0.16, 0.14], ['neck2', 0.27, 0.16], ['neck3', 0.31, 0.17], ['head', 0.26, 0.53]];
export const CHANNELS = ['yaw', 'pitch', 'tilt', 'lean', 'shake', 'roll', 'tail', 'tailYaw', 'spread', 'lift', 'spreadL', 'liftL', 'spreadR', 'liftR', 'fluff', 'breath', 'blinkL', 'blinkR', 'beak_open', 'crouch', 'sway', 'jump', 'walk', 'fold', 'foldL', 'foldR', 'twist', 'twistL', 'twistR', 'sweep', 'sweepL', 'sweepR'];   // fold 0..1: wrist flexes and the hand swings back; twist: degrees about the hand's long axis

export function makeRig(bird) {
  bird.updateMatrixWorld(true);
  const bones = {}, morphs = {};
  bird.traverse((o) => {
    if (o.isBone) bones[o.name] = { o, q0: o.quaternion.clone(), p0: o.position.clone(), w: o.getWorldQuaternion(new T.Quaternion()), inv: new T.Matrix3().setFromMatrix4(o.parent.matrixWorld.clone().invert()) };
    if (o.morphTargetDictionary) for (const [k, i] of Object.entries(o.morphTargetDictionary)) (morphs[k] ||= []).push([o.morphTargetInfluences, i]);
  });
  const q = new T.Quaternion(), t = new T.Quaternion(), v = new T.Vector3();
  const turn = (name, ...rs) => {
    const b = bones[name]; q.identity();
    for (let i = 0; i < rs.length; i += 2) q.multiply(t.setFromAxisAngle(AX[rs[i]], rs[i + 1] * D));
    b.o.quaternion.copy(b.w).invert().premultiply(b.q0).multiply(q).multiply(b.w);
  };
  // Folded, the wing stands vertical against her side, top face out, like a closed door. Opening turns it to its flight pose: span out and a little back, top face up. Measured from the bind pose.
  const open = {}, W = (x, y, z, b) => new T.Vector3(x, y, z).applyQuaternion(b.w), basis = (a, b) => new T.Matrix4().makeBasis(a, b, new T.Vector3().crossVectors(a, b));
  for (const [s, S] of [[1, 'L'], [-1, 'R']]) {
    const a = SWEEP * D, mb = basis(W(s, 0, 0, bones['upper_arm' + S]), W(0, 1, 0, bones['upper_arm' + S])), mt = basis(new T.Vector3(0, 1, 0), new T.Vector3(s * Math.cos(a), 0, -Math.sin(a)));
    open[S] = new T.Quaternion().setFromRotationMatrix(mt.multiply(mb.transpose()));
  }
  const ID = new T.Quaternion(), qa = new T.Quaternion(), qb = new T.Quaternion(), qc = new T.Quaternion(), turnQ = (name, w) => { const b = bones[name]; b.o.quaternion.copy(b.w).invert().premultiply(b.q0).multiply(w).multiply(b.w); };
  const move = (name, x, y, z) => { const b = bones[name]; b.o.position.copy(b.p0).add(v.set(x, z, -y).multiplyScalar(0.01).applyMatrix3(b.inv)); };
  const morph = (k, x) => { for (const [a, i] of morphs[k] || []) a[i] = x; };
  const api = {
    bones, morphs,
    apply(c) {
      for (const [n, a, b] of NECK) turn(n, 'z', a * c.yaw, 'x', b * c.pitch, 'y', b * c.tilt);
      turn('spine', 'x', c.lean, 'z', c.shake, 'y', c.roll);
      turn('tail', 'x', c.tail, 'z', c.tailYaw);
      for (const [s, S] of [[1, 'L'], [-1, 'R']]) {
        const sp = c.spread + c['spread' + S], li = c.lift + c['lift' + S], w = 0.278 * c.fluff + 0.012 * c.breath;
        qa.copy(ID).slerp(open[S], clamp(sp, 0, 1.2)); qb.setFromAxisAngle(AX.y, -s * li * D); qc.setFromAxisAngle(AX.z, s * (c.sweep + c['sweep' + S]) * D); turnQ('upper_arm' + S, qb.multiply(qc).multiply(qa));
        turn('forearm' + S, 'x', FORE * sp); turn('hand' + S, 'x', HANDSW * sp +  FOLD * (c.fold + c['fold' + S])); bones['hand' + S].o.quaternion.multiply(t.setFromAxisAngle(T.Object3D.DEFAULT_UP, s * (c.twist + c['twist' + S]) * D));
        move('upper_arm' + S, s * w, 0, 0.12 * w);
      }
      move('root', c.walk, 0, c.jump); move('hip', c.sway, 0, c.crouch);
      morph('fluff', c.fluff); morph('breath', c.breath); morph('beak_open', Math.max(0, c.beak_open));
      morph('blink.L', T.MathUtils.clamp(c.blinkL, 0, 1)); morph('blink.R', T.MathUtils.clamp(c.blinkR, 0, 1));
      fx.update(c);
    },
  };
  const fx = makeFeathers(bird, api);
  return api;
}
