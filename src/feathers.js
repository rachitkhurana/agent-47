import * as T from 'three';

// Real flight feathers on the arm bones: cut-out cards that fan out as she spreads and take over from the painted sheet.
// Everything is laid out in the bone frames at rest (mm): Y runs down the bone, Z is across the wing (+Z is the trailing edge once she opens; the layout below is written with -Z trailing and mirrored in update), +X is the upper face on the left wing.
const D = Math.PI / 180, MM = 0.001, BAND = true, DX = -2.4, LONG = 1.38;   // BAND: pale band across the inner vanes; DX: mm the stack sits above the bone plane
const COLS = 8, ROWS = 6, CW = 96, CH = 384;       // atlas: 4 upper-face variants, then the same 4 from below; rows are feather kinds
const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// kind rows: shape of the vane and how it is painted
const KINDS = [
  { rx: 0.3, ts: 0.55, tp: 2.1, edge: 0.8, tip: 1.6, notch: 0.16, sky: 0.3, band: [0.3, 0.56], split: 0.7 },    // 0 primary: narrow outer vane
  { rx: 0.4, ts: 0.56, tp: 3.2, edge: 0.9, tip: 1.8, notch: 0, sky: 0.3, band: [0.28, 0.54], split: 0.3 },       // 1 secondary: blunt
  { rx: 0.44, ts: 0.46, tp: 2.4, edge: 3.4, tip: 0, notch: 0, sky: 0.12, band: null, split: 0 },                // 2 tertial
  { rx: 0.5, ts: 0.36, tp: 2.2, edge: 3.2, tip: 0, notch: 0, sky: 0.1, band: null, split: 0 },                  // 3 greater covert
  { rx: 0.42, ts: 0.4, tp: 2.2, edge: 2.4, tip: 0, notch: 0, sky: 0.1, band: null, split: 0 },                    // 4 primary covert
  { rx: 0.5, ts: 0.45, tp: 2, edge: 0, tip: 0, notch: 0, sky: 0, band: null, split: 1, under: true },                   // 5 underwing covert: soft, pale, body colour
];

// [kind, rootY, rootZ, layer, length, width, angle at full spread, twist at full spread (deg), fan group]
const HAND = [], FORE = [], UPPER = [];
for (let i = 0; i < 10; i++) {                       // primaries p1..p10, inner to outer; the outer two are short, p8 and p9 longest
  const tipY = [36, 38.5, 41, 43.5, 46, 48.5, 51, 53, 55, 50][i] * LONG, y = 0.6 + 1.5 * i, th = [39.7, 36.7, 33.7, 30.7, 27.7, 24.5, 20.5, 16, 11, 5][i];
  HAND.push([0, y, -0.4 - 0.1 * (9 - i), 9 - i, tipY - y, 6.2 + 0.1 * i - (i > 8 ? 1 : 0), th, 7 * (i / 9), 'hand']);
}
for (let i = 0; i < 10; i++) {                       // secondaries s1 (at the wrist) .. s10
  const y = 19.5 - 1.8 * i;
  FORE.push([1, y, -1.5 - 0.15 * i, 9 - i, 42 - 0.4 * i, 10.5, 40 + 4.5 * i + ((i * 5) % 3 - 1) * 1.3, 2.5, 'fore']);
}
for (let i = 0; i < 10; i++) FORE.push([5, 20 - 1.9 * i, -0.5 - 0.2 * i, -22 - i, 14 - 0.2 * i, 7.2, 40 + 3.4 * i, 1.5, 'fore']);   // underwing coverts, below the flights
// tertials ride the forearm bone so they lie in the same plane as the secondaries, just past the elbow
for (let i = 0; i < 3; i++) FORE.push([2, -0.3 - 1.8 * i, -3 - 0.15 * i, -1 - i, 40 - 3 * i, 10, 88 + 7 * i, 2, 'fore']);

const GROUPS = { hand: HAND, fore: FORE, upper: UPPER };

function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// average colour of a patch of the painted wing texture, so her real feathers match the sheet
function sample(img, x, y, w, h) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); g.drawImage(img, x, y, w, h, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data, o = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) o[k] += d[i + k] / 256;
    return o.map((v) => v);
  } catch { return null; }
}
const css = (c, k = 1, a = 1) => `rgba(${c.map((v) => Math.round(Math.min(255, v * k))).join(',')},${a})`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function makeAtlas(sky, coal) {
  const cv = document.createElement('canvas'); cv.width = COLS * CW; cv.height = ROWS * CH; const g = cv.getContext('2d');
  const white = [236, 243, 249];
  KINDS.forEach((K, row) => {
    for (let col = 0; col < COLS; col++) {
      const ventral = col >= 4, rnd = rng(row * 131 + (col % 4) * 17 + 5), pad = 3, fx = col * CW + pad, fw = CW - 2 * pad, fy = (ROWS - 1 - row) * CH + pad, fh = CH - 2 * pad;
      const X = (u) => fx + fw * u, Y = (v) => fy + fh * (1 - v);
      const prof = (v, side) => {                                       // half-width of a vane at v, 0..1 of its maximum
        const base = 0.07 + 0.93 * ease(0, 0.17, v), t = v > K.ts ? (v - K.ts) / (1 - K.ts) : 0, cap = Math.pow(Math.max(0, 1 - Math.pow(t, K.tp)), 1 / 1.7);
        const cut = side > 0 && K.notch ? 1 - K.notch * Math.sin(Math.PI * ease(0.5, 0.78, v) * (1 - ease(0.78, 0.9, v))) : 1;
        return base * cap * cut;
      };
      const N = 44, outline = () => { g.beginPath(); for (let i = 0; i <= N; i++) { const v = i / N; g.lineTo(X(K.rx - K.rx * prof(v, -1)), Y(v)); } for (let i = N; i >= 0; i--) { const v = i / N; g.lineTo(X(K.rx + (1 - K.rx) * prof(v, 1)), Y(v)); } g.closePath(); };
      g.save(); outline(); g.clip();
      // body colour: charcoal, bluer toward the base
      let body = K.under ? [186, 216, 238] : ventral ? (K.band ? [150, 158, 169] : [176, 188, 202]) : coal;
      const grad = g.createLinearGradient(0, Y(0), 0, Y(1));
      if (K.under) { grad.addColorStop(0, css([150, 196, 226])); grad.addColorStop(0.5, css(body)); grad.addColorStop(1, css([232, 244, 250])); }
      else if (ventral) { grad.addColorStop(0, css([206, 213, 221])); grad.addColorStop(0.3, css(body)); grad.addColorStop(0.6, css(body)); grad.addColorStop(1, css(K.band ? [92, 100, 112] : [140, 152, 168])); }   // silvery, darker grey at the tips
      else { grad.addColorStop(0, css(mix(body, sky, Math.min(1, K.sky * 1.5)))); grad.addColorStop(0.3, css(mix(body, sky, K.sky * 0.4))); grad.addColorStop(0.6, css(body)); grad.addColorStop(1, css(body, 0.72)); }
      g.fillStyle = grad; g.fillRect(col * CW, fy - pad, CW, CH);
      if (!ventral && K.rx < 0.45) { g.fillStyle = css([70, 105, 160], 1, 0.06); g.fillRect(fx, fy, fw * K.rx, fh); }   // outer vane a little bluer
      // barbs: fine lines leaving the rachis toward the tip
      for (let side = -1; side <= 1; side += 2) {
        const reach = side < 0 ? K.rx : 1 - K.rx;
        for (let v = 0.02; v < 1; v += 1.15 / fh) {
          const e = reach * fw * prof(v, side), dy = e * (0.7 + rnd() * 0.25), k = 0.78 + rnd() * 0.44, light = rnd() < 0.5;
          g.strokeStyle = ventral ? (light ? css([248, 250, 252], 1, 0.3) : css(body, 0.78, 0.35)) : light ? css(mix(body, [120, 150, 195], 0.2), 1, 0.2) : css(body, 0.4, 0.5); g.lineWidth = 0.8 + rnd() * 0.6;
          g.beginPath(); g.moveTo(X(K.rx), Y(v)); g.quadraticCurveTo(X(K.rx) + side * e * 0.55, Y(v) - dy * 0.15 * k, X(K.rx) + side * e, Y(v) - dy); g.stroke();
        }
      }
      // pale band across the inner vane: from below it is the white flash, from above only a hint
      if (BAND && K.band) {
        const [a0, b0] = ventral ? [0.16, 0.66] : [0.08, 0.3], al = ventral ? 1 : 0.14, bg = g.createLinearGradient(0, Y(a0), 0, Y(b0));
        bg.addColorStop(0, css(white, 1, 0)); bg.addColorStop(0.2, css(white, 1, al)); bg.addColorStop(0.8, css(white, 1, al)); bg.addColorStop(1, css(white, 1, 0));
        g.fillStyle = bg; const x0 = ventral ? fx : X(K.rx); g.fillRect(x0, Y(b0), fx + fw - x0, Y(a0) - Y(b0));
      }
      // edges: thin, uneven, off-white, fading toward the base; flights barely have one
      const off = [222, 230, 236], x = (sd, v) => X(K.rx + sd * (sd < 0 ? K.rx : 1 - K.rx) * prof(v, sd));
      const rim = (w, al, v0) => { g.lineCap = 'round'; for (const sd of [-1, 1]) for (let i = 0; i < N; i++) { const v = i / N, f = ease(v0, v0 + 0.3, v); if (f <= 0) continue; g.strokeStyle = css(off, 1, al * f * (0.55 + 0.7 * rnd())); g.lineWidth = w * 2 * (0.5 + rnd()); g.beginPath(); g.moveTo(x(sd, v), Y(v)); g.lineTo(x(sd, (i + 1) / N), Y((i + 1) / N)); g.stroke(); } };
      if (K.under) {}
      else if (ventral) { if (K.edge <= 2) rim(K.edge, 0.08, 0.3); }   // the underside has no scalloped edges
      else { if (K.edge > 2) { rim(K.edge * 1.8, 0.1, 0.1); rim(K.edge * 0.8, 0.55, 0.12); } else rim(K.edge, 0.2, 0.3); if (K.tip) rim(K.tip * 0.7, 0.22, K.ts - 0.12); }
      g.restore();
      // rachis
      if (ventral) { g.strokeStyle = css([150, 158, 168], 1, 0.7); g.lineWidth = 1.8; g.beginPath(); g.moveTo(X(K.rx), Y(0)); g.lineTo(X(K.rx), Y(0.97)); g.stroke(); }
      else { const ra = 0.3 + 0.2 * rnd(), rg = g.createLinearGradient(0, Y(0), 0, Y(0.9)), rc = mix(body, [104, 114, 126], 0.6); rg.addColorStop(0, css(rc, 1, ra)); rg.addColorStop(0.6, css(rc, 1, ra * 0.5)); rg.addColorStop(1, css(rc, 1, 0)); g.strokeStyle = rg; g.lineWidth = 1 + 0.3 * rnd(); g.beginPath(); g.moveTo(X(K.rx), Y(0)); g.lineTo(X(K.rx), Y(0.9)); g.stroke(); }
      // splits: a barb gap or two
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
      for (let n = 0; n < 2; n++) if (rnd() < K.split) { const v = 0.4 + rnd() * 0.5, side = rnd() < 0.55 ? 1 : -1, e = (side < 0 ? K.rx : 1 - K.rx) * fw * prof(v, side); g.beginPath(); g.moveTo(X(K.rx) + side * (e + 2), Y(v)); g.lineTo(X(K.rx) + side * e * 0.62, Y(v) - e * 0.62); g.lineTo(X(K.rx) + side * (e + 2), Y(v) - e * 0.75); g.fill(); }
      g.globalCompositeOperation = 'source-over';
    }
  });
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter; return tex;
}

// a unit card: u across, v along, cupped across and drooping toward the tip
function cardGeometry() {
  const g = new T.PlaneGeometry(1, 1, 4, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + 0.5; p.setXYZ(i, x, y, -0.03 * y * y - 0.03 * (2 * x) * (2 * x)); }
  g.computeVertexNormals(); return g;
}

export function makeFeathers(bird, rig) {
  if (new URLSearchParams(location.search).has('nofeathers')) return { update() {} };
  const DBG = new URLSearchParams(location.search).has('tint');   // diagnostic: feathers coloured by index, bones as dots
  const wings = {}; bird.traverse((o) => { if (o.isSkinnedMesh && /^wing[LR]$/.test(o.name)) wings[o.name.slice(4)] = o; });
  const ref = wings.L; if (!ref) return { update() {} };
  const img = ref.material.map?.image, sky = (img && sample(img, 0, 0, 320, 512)) || [90, 160, 215], coal = ((img && sample(img, 0, 1024, 320, 512)) || [72, 90, 106]).map((v) => v * 0.17);   // the painted tile is lit; her flights read near-black
  const atlas = makeAtlas(sky, coal), geo = cardGeometry(), rough = ref.material.roughness;
  const lights = []; bird.parent?.traverse((o) => { if (o.isDirectionalLight) lights.push(new T.Vector4(...o.position.clone().sub(o.target.position).normalize().toArray(), o.intensity)); });
  while (lights.length < 2) lights.push(new T.Vector4(0, 1, 0, 0));
  const shared = { uLights: { value: lights.slice(0, 2) }, uTrans: { value: 0.3 }, uTint: { value: new T.Vector3(0.95, 0.88, 0.78) } };
  const mat = new T.MeshStandardMaterial({ map: atlas, roughness: Math.max(rough, 0.88), metalness: 0, side: T.DoubleSide, alphaTest: 0.5, transparent: false, envMapIntensity: 0.18 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aInfo; varying vec4 vInfo; varying vec2 vFU; varying vec3 vTan;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvTan = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(0.0, 1.0, 0.0)); vInfo = aInfo; vFU = vec2(mix(uv.x, 1.0 - uv.x, aInfo.z), uv.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vInfo; varying vec2 vFU; varying vec3 vTan; uniform vec4 uLights[2]; uniform float uTrans; uniform vec3 uTint;`)
      .replace('#include <map_fragment>', `float acol = vInfo.y + (gl_FrontFacing ? 0.0 : 4.0);\nvec4 sampledDiffuseColor = texture2D(map, vec2((vFU.x + acol) / ${COLS}.0, (vFU.y + vInfo.x) / ${ROWS}.0)); diffuseColor *= sampledDiffuseColor; diffuseColor.rgb *= 0.7 + 0.6 * vInfo.w;`)
      .replace('#include <color_fragment>', DBG ? 'diffuseColor.rgb = vColor.rgb;' : '#include <color_fragment>')
      .replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', 'vec3 outgoingLight = totalDiffuse + totalSpecular * (0.3 + 0.7 * smoothstep(0.08, 0.4, dot(diffuseColor.rgb, vec3(0.33)))) + totalEmissiveRadiance;')   // near-black tops: little grey spec wash
      .replace('#include <opaque_fragment>', `float lit = 0.0; for (int i = 0; i < 2; i++) { vec3 Lv = normalize((viewMatrix * vec4(uLights[i].xyz, 0.0)).xyz); lit += uLights[i].w * pow(clamp(-dot(normal, Lv), 0.0, 1.0), 1.5); }
outgoingLight += mix(diffuseColor.rgb, uTint, 0.5) * uTrans * lit * (0.1 + 0.9 * dot(diffuseColor.rgb, vec3(0.33)));   // pale underside glows, the dark top barely does
vec3 Vv = normalize(vViewPosition), Tv = normalize(vTan); float sh = 0.0; for (int i = 0; i < 2; i++) { vec3 Hv = normalize(normalize((viewMatrix * vec4(uLights[i].xyz, 0.0)).xyz) + Vv); float th = dot(Tv, Hv); sh += uLights[i].w * pow(sqrt(max(0.0, 1.0 - th * th)), 70.0); }
outgoingLight += vec3(0.30, 0.42, 0.62) * sh * 0.045 * (1.0 - smoothstep(0.1, 0.45, dot(diffuseColor.rgb, vec3(0.33))));   // sheen along the rachis, only on the dark parts\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'plumes';
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: atlas, alphaTest: 0.5 });   // shadows with the cut-out shape
  depth.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aInfo; varying vec4 vInfo; varying vec2 vFU;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvInfo = aInfo; vFU = vec2(mix(uv.x, 1.0 - uv.x, aInfo.z), uv.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vInfo; varying vec2 vFU;`).replace('#include <map_fragment>', `vec4 sampledDiffuseColor = texture2D(map, vec2((vFU.x + vInfo.y) / ${COLS}.0, (vFU.y + vInfo.x) / ${ROWS}.0)); diffuseColor *= sampledDiffuseColor;`);
  };
  depth.customProgramCacheKey = () => 'plumedepth';

  const out = { L: [], R: [] }, v3 = new T.Vector3(), a = new T.Vector3(), n = new T.Vector3(), b = new T.Vector3(), p = new T.Vector3(), m4 = new T.Matrix4(), X = new T.Vector3(1, 0, 0);
  for (const S of ['L', 'R']) {
    const side = S === 'L' ? 1 : -1, wing = wings[S], B = rig.bones;
    const bones = { hand: B['hand' + S].o, fore: B['forearm' + S].o, upper: B['upper_arm' + S].o };
    const U = { uIdxH: { value: wing.skeleton.bones.indexOf(bones.hand) }, uIdxF: { value: wing.skeleton.bones.indexOf(bones.fore) }, uHand: { value: 0 }, uBody: { value: new T.Color('#6fd0f0') }, uToHand: { value: new T.Matrix4().multiplyMatrices(wing.skeleton.boneInverses[wing.skeleton.bones.indexOf(bones.hand)], wing.bindMatrix) }, uToFore: { value: new T.Matrix4().multiplyMatrices(wing.skeleton.boneInverses[wing.skeleton.bones.indexOf(bones.fore)], wing.bindMatrix) } };
    handOff(wing, U, S);
    const parts = {};
    for (const [g, list] of Object.entries(GROUPS)) {
      const info = new Float32Array(list.length * 4), gg = geo.clone();
      list.forEach((f, i) => info.set([f[0], i % 4, side > 0 ? 1 : 0, ((i * 7919) % 100) / 100], i * 4));
      gg.setAttribute('aInfo', new T.InstancedBufferAttribute(info, 4)); const mesh = new T.InstancedMesh(gg, mat, list.length);
      if (DBG) {
        let ip = 0, is = 0; list.forEach((f, i) => { const c = new T.Color(); if (f[0] === 0) c.setHSL((9 - ip++) / 9 * 0.16, 1, 0.5); else if (f[0] === 1) c.setHSL(0.33 + (is++) / 9 * 0.33, 1, 0.5); else if (f[0] === 2) c.setHSL(0.85, 1, 0.5); else c.setRGB(1, 1, 1); mesh.setColorAt(i, c); });
        bones[g].add(...[0].map(() => { const d = new T.Mesh(new T.SphereGeometry(1, 8, 8), new T.MeshBasicMaterial({ color: g === 'hand' ? 0xff00ff : g === 'fore' ? 0x00ffff : 0xffffff, depthTest: false })); d.scale.setScalar(0.12); d.renderOrder = 9; return d; }));
      }
      mesh.name = `plumes.${g}.${S}`; mesh.scale.setScalar(100); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = true; mesh.customDepthMaterial = depth; mesh.visible = false; bones[g].add(mesh); parts[g] = mesh;
    }
    out[S] = { side, parts, U, sheet: wing.material };
  }

  const wing = (W, c) => {
    const S = W === out.L ? 'L' : 'R', sp = Math.max(0, c.spread + c['spread' + S]), fo = Math.min(1, Math.max(0, c.fold + c['fold' + S])), side = W.side;
    const grow = ease(0.18, 0.6, sp), on = sp > 0.18, sink = (1 - ease(0.18, 0.5, sp)) * 3; W.U.uHand.value = ease(0.2, 0.45, sp); W.sheet.polygonOffset = on; W.sheet.polygonOffsetFactor = W.sheet.polygonOffsetUnits = -2;   // the sheet wins overlaps on top   // sink: feathers start under the sheet and rise as it fades
    for (const [g, list] of Object.entries(GROUPS)) {
      const mesh = W.parts[g]; mesh.visible = on; if (!on) continue;
      const fan = Math.min(1.12, sp * (g === 'hand' ? 1 - 0.85 * fo : g === 'fore' ? 1 - 0.3 * fo : 1));
      for (let i = 0; i < list.length; i++) {
        const [kind, y, z, layer, len, wid, th, tw, ] = list[i], K = KINDS[kind], al = th * D * fan, ca = Math.cos(al), sa = Math.sin(al);
        a.set(0, ca, sa); n.set(side, 0, 0); b.crossVectors(a, n);
        const ft = tw * D * fan; n.multiplyScalar(Math.cos(ft)).addScaledVector(b, Math.sin(ft)); b.crossVectors(a, n);
        p.set(side * (DX + 0.06 * layer - sink), y, -z).multiplyScalar(MM).addScaledVector(b, -side * (0.5 - K.rx) * wid * MM);
        const ln = kind === 0 ? len * (1 / LONG + (1 - 1 / LONG) * grow) : len;   // primaries fold up to the sheet's length
        m4.makeBasis(b.multiplyScalar(wid * MM), a.multiplyScalar(ln * MM), n.multiplyScalar(ln * MM)).setPosition(p);
        mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  return { update(c) { wing(out.L, c); wing(out.R, c); } };
}

// the painted sheet fades out (hashed, no pop) where the real feathers take over: the hand and the trailing edge of the forearm
function handOff(mesh, U, S) {
  const m = (mesh.material = mesh.material.clone()), prev = m.onBeforeCompile, k0 = m.customProgramCacheKey();
  const patch = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uIdxH, uIdxF; uniform mat4 uToFore, uToHand; varying vec2 vW; varying vec3 vRP, vRH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float wH = 0.0, wF = 0.0; for (int k = 0; k < 4; k++) { wH += skinWeight[k] * step(abs(skinIndex[k] - uIdxH), 0.5); wF += skinWeight[k] * step(abs(skinIndex[k] - uIdxF), 0.5); }
vRP = (uToFore * vec4(position, 1.0)).xyz; vRH = (uToHand * vec4(position, 1.0)).xyz; vW = vec2(wH, wF);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHand; uniform vec3 uBody; varying vec2 vW; varying vec3 vRP, vRH;')
      .replace('#include <map_fragment>', `#include <map_fragment>
if (!gl_FrontFacing && uHand > 0.0) {   // underwing: soft body-coloured coverts near the shoulder, feathered out toward the wrist
  float nz = fract(sin(dot(floor(vMapUv * 900.0), vec2(12.9898, 78.233))) * 43758.5453);
  if (uHand * smoothstep(-1.5, -0.3, vRP.y) > 0.25 + 0.4 * nz) discard;
  vec3 soft = mix(uBody, vec3(0.8, 0.9, 0.96), 0.55 * smoothstep(-1.2, 0.2, vRP.y)) * (0.9 + 0.25 * nz + 0.3 * dot(diffuseColor.rgb, vec3(0.33)));
  diffuseColor.rgb = mix(diffuseColor.rgb, soft, uHand);
}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (uHand > 0.0) {   // the flights' side of the sheet goes; the covert layer along the leading edge stays and scallops over their bases
  float jh = 0.14 * abs(fract(vRH.y * 2.2) - 0.5), jf = 0.14 * abs(fract(vRP.y * 2.2) - 0.5);
  float hide = vW.x * step(mix(2.5, 0.55 + jh, uHand), vRH.z) + vW.y * step(mix(2.5, 0.55 + jf, uHand), vRP.z);
  if (hide > 0.5) discard;
}`);
  };
  m.onBeforeCompile = function (s, r) { prev?.call(this, s, r); patch(s); };
  m.customProgramCacheKey = () => k0 + 'handoff' + S;
  // the hidden part of the sheet casts no shadow either
  const d = (mesh.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: m.map })); d.onBeforeCompile = patch; d.customProgramCacheKey = () => 'sheetdepth' + S;
}
