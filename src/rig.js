import * as T from 'three';

// Drives the skeleton and shape keys from named channels (degrees or cm), so any mix of movements blends.
const D = Math.PI / 180, AX = { x: new T.Vector3(1, 0, 0), y: new T.Vector3(0, 0, -1), z: new T.Vector3(0, 1, 0) }; // Blender axes
const NECK = [['neck1', 0.16, 0.14], ['neck2', 0.27, 0.16], ['neck3', 0.31, 0.17], ['head', 0.26, 0.53]];
export const CHANNELS = ['yaw', 'pitch', 'tilt', 'lean', 'shake', 'roll', 'tail', 'tailYaw', 'spread', 'lift', 'spreadL', 'liftL', 'spreadR', 'liftR', 'fluff', 'breath', 'blinkL', 'blinkR', 'beak_open', 'crouch', 'sway', 'jump', 'walk'];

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
  const move = (name, x, y, z) => { const b = bones[name]; b.o.position.copy(b.p0).add(v.set(x, z, -y).multiplyScalar(0.01).applyMatrix3(b.inv)); };
  const morph = (k, x) => { for (const [a, i] of morphs[k] || []) a[i] = x; };
  return {
    bones, morphs,
    apply(c) {
      for (const [n, a, b] of NECK) turn(n, 'z', a * c.yaw, 'x', b * c.pitch, 'y', b * c.tilt);
      turn('spine', 'x', c.lean, 'z', c.shake, 'y', c.roll);
      turn('tail', 'x', c.tail, 'z', c.tailYaw);
      for (const [s, S] of [[1, 'L'], [-1, 'R']]) {
        const sp = c.spread + c['spread' + S], li = c.lift + c['lift' + S], w = 0.278 * c.fluff + 0.012 * c.breath;
        turn('upper_arm' + S, 'y', -s * li, 'z', -57 * s * sp); turn('forearm' + S, 'z', -16 * s * sp); turn('hand' + S, 'z', -9 * s * sp);
        move('upper_arm' + S, s * w, 0, 0.12 * w);
      }
      move('root', c.walk, 0, c.jump); move('hip', c.sway, 0, c.crouch);
      morph('fluff', c.fluff); morph('breath', c.breath); morph('beak_open', Math.max(0, c.beak_open));
      morph('blink.L', T.MathUtils.clamp(c.blinkL, 0, 1)); morph('blink.R', T.MathUtils.clamp(c.blinkR, 0, 1));
    },
  };
}
