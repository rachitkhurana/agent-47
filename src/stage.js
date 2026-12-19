import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Window-lit room, matched to the light in her videos. Units are metres.
export function makeStage(canvas) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(17, 1, 0.01, 10);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NoToneMapping;
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.28;

  const bg = document.createElement('canvas'); bg.width = 1024; bg.height = 1024;
  const g = bg.getContext('2d'), r = g.createRadialGradient(330, 260, 60, 480, 480, 900);
  r.addColorStop(0, '#cfdbd6'); r.addColorStop(0.55, '#b7c7c2'); r.addColorStop(1, '#8c9c98');
  g.fillStyle = r; g.fillRect(0, 0, 1024, 1024);
  scene.background = new T.CanvasTexture(bg); scene.background.colorSpace = T.SRGBColorSpace;

  scene.add(new T.HemisphereLight('#eef6ff', '#b9aea0', 1.15));
  const key = new T.DirectionalLight('#fff6ea', 1.65); key.position.set(-0.35, 0.5, 0.42); key.target.position.set(0, 0.05, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.0012; key.shadow.radius = 7;
  Object.assign(key.shadow.camera, { left: -0.12, right: 0.12, top: 0.12, bottom: -0.12, near: 0.1, far: 1.4 });
  const rim = new T.DirectionalLight('#dcebff', 0.75); rim.position.set(0.4, 0.3, -0.5);
  scene.add(key, key.target, rim);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 0.12; controls.maxDistance = 1.4;
  const size = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  addEventListener('resize', size); size();
  return { scene, camera, renderer, controls, key };
}

export async function loadBird(scene, url = `${import.meta.env.BASE_URL}agent47.glb`, onLoad) {
  const { scene: bird, animations } = await new GLTFLoader().loadAsync(url, (e) => onLoad?.(e.loaded / (e.total || 35440676)));
  bird.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.castShadow = !/down/i.test(o.name); o.receiveShadow = true;
    if (o.material.map) o.material.map.anisotropy = 16;
    if (/down/i.test(o.name)) {                                                    // tufts keep the body's shading from both sides
      o.material = o.material.clone();
      o.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
    }
  });
  scene.add(bird);
  return { bird, animations };
}

export const VIEWS = { body: [-22, 8, 0.62, 0.043], face: [-20, 4, 0.34, 0.07], front: [0, 4, 0.34, 0.07], left: [75, 6, 0.8, 0.03], right: [-75, 6, 0.8, 0.03], back: [205, 22, 0.8, 0.035] };
export function look(stage, name) {
  const [a, e, d, y] = VIEWS[name], s = Math.PI / 180, k = Math.max(1, 1 / stage.camera.aspect);
  const z = name === 'left' || name === 'right' || name === 'back' ? -0.02 : 0.01;
  stage.controls.target.set(0, y, z);
  stage.camera.position.set(Math.sin(a * s) * Math.cos(e * s) * d * k, y + Math.sin(e * s) * d * k, z + Math.cos(a * s) * Math.cos(e * s) * d * k);
  stage.controls.update();
}
