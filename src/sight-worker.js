import { FaceLandmarker, GestureRecognizer } from '@mediapipe/tasks-vision';
// Second lock besides the server's policy: this thread may only load files from this page's own address.
const load = self.fetch.bind(self), mine = (u) => { const x = new URL(u?.url || u, import.meta.url); return x.protocol === 'blob:' || x.origin === self.location.origin; };
self.fetch = (u, o) => (mine(u) ? load(u, o) : Promise.reject(new TypeError('Outside address blocked')));
self.XMLHttpRequest = self.WebSocket = self.EventSource = undefined;
// Face tracking off the main thread, so she never stutters. Frames are closed right after use.
let tracker, hands;
const asset = (p) => new URL(import.meta.env.BASE_URL + p, import.meta.url).href;
const local = async (u, type) => URL.createObjectURL(new Blob([await (await fetch(u)).arrayBuffer()], { type }));
const gpu = (file) => ({ baseOptions: { modelAssetPath: file, delegate: 'GPU' } }), cpu = (file) => ({ baseOptions: { modelAssetPath: file, delegate: 'CPU' } });
const files = async () => ({ wasmLoaderPath: await local(asset('vision/vision_wasm_module_internal.js'), 'text/javascript'), wasmBinaryPath: asset('vision/vision_wasm_module_internal.wasm') });   // a fresh loader each: MediaPipe uses it up
// One worker runs the face, another the hands, so neither waits for the other.
onmessage = async ({ data }) => {
  try {
    if (data.start) {
      const pick = data.gpu ? gpu : cpu;
      if (data.start === 'face') tracker ||= await FaceLandmarker.createFromOptions(await files(), { ...pick(asset('vision/face_landmarker.task')), runningMode: 'VIDEO', numFaces: 1, minFaceDetectionConfidence: 0.4, minTrackingConfidence: 0.4, outputFaceBlendshapes: true });
      else if (!hands) {
        const make = async (on) => { const h = await GestureRecognizer.createFromOptions(await files(), { ...on(asset('vision/gesture_recognizer.task')), runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.35, minTrackingConfidence: 0.35 });
          // the first hand is slow while the graphics chip gets ready, so show it a drawn one now
          const pic = await createImageBitmap(await (await fetch(asset('hand/warm-up.jpg'))).blob()); for (const at of [1, 2, 3]) h.recognizeForVideo(pic, at); pic.close(); return h; };
        try { hands = await make(pick); } catch (e) { if (!data.gpu) throw e; hands = await make(cpu); }
      }
      return postMessage({ ready: true, bones: GestureRecognizer.HAND_CONNECTIONS.map((c) => [c.start, c.end]), lines: FaceLandmarker.FACE_LANDMARKS_CONTOURS.map((c) => [c.start, c.end]) });
    }
    const t = performance.now();
    if (hands) {
      const q = hands.recognizeForVideo(data.frame, data.at); data.frame.close();
      // MediaPipe names your actual hand as long as the picture is not mirrored, and ours is not (tools/hand-side.mjs proves it)
      return postMessage({ cost: performance.now() - t, at: data.at, hands: q.landmarks.map((l, i) => ({ pts: Float32Array.from(l.flatMap((k) => [k.x, k.y])), world: Float32Array.from(q.worldLandmarks[i].flatMap((k) => [k.x, k.y, k.z])), side: q.handedness[i]?.[0]?.categoryName === 'Left' ? 'left' : 'right', name: q.gestures[i]?.[0]?.categoryName, score: q.gestures[i]?.[0]?.score || 0 })) });
    }
    const r = tracker.detectForVideo(data.frame, data.at), p = r.faceLandmarks[0]; data.frame.close();
    const s = p && Object.fromEntries(r.faceBlendshapes[0].categories.map((c) => [c.categoryName, c.score]));
    const pts = p && data.points ? new Float32Array(p.length * 2) : null; pts && p.forEach((q, i) => { pts[i * 2] = q.x; pts[i * 2 + 1] = q.y; });
    postMessage({ cost: performance.now() - t, pts, p: p && { a: [p[33].x, p[33].y], b: [p[263].x, p[263].y], smile: (s.mouthSmileLeft + s.mouthSmileRight) / 2, closed: Math.min(s.eyeBlinkLeft, s.eyeBlinkRight) } }, pts ? [pts.buffer] : []);
  } catch (e) { data.frame?.close(); postMessage({ error: String(e) }); }
};
