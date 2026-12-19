import { SONGS } from './voice.js';
import { Hands } from './hands.js';
import { ASK } from './start.js';
import workerUrl from './sight-worker.js?worker&url';

// Sight and hearing. Frames and samples are used once, in memory, and dropped. Nothing is stored or sent.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), R = (a, b) => a + Math.random() * (b - a);

export class Sight {
  constructor(on) { this.on = on; this.hands = new Hands(on); this.here = false; this.seenAt = -1e9; this.goneAt = performance.now(); this.f = null; }
  async start(given) {
    this.stream = given || (await navigator.mediaDevices.getUserMedia({ video: ASK.camera, audio: false }));
    const v = this.video = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = this.stream; await v.play();
    this.stream.getVideoTracks()[0].addEventListener('ended', () => this.on.lost?.());
    const hire = async (start) => {
      const start_ = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL(workerUrl, location.href).href)}`], { type: 'text/javascript' })), w = new Worker(start_, { type: 'module' }),   // started from a blob so it inherits this page's no-outside-traffic policy
        gpu = !/[?&]cpu/.test(location.search) && start === 'hands';
      await new Promise((ok, no) => { w.onmessage = ({ data }) => (data.ready ? ((this.lines = data.lines), (this.bones = data.bones), ok()) : no(new Error(data.error))); w.onerror = (e) => no(new Error(e.message)); w.postMessage({ start, gpu }); }); return w;
    };
    if (!this.handWorker) {
      const [f, h] = await Promise.all([hire('face'), hire('hands')]); this.faceWorker = f; this.handWorker = h;
      f.onmessage = ({ data }) => { f.busy = false; if (data.error) console.warn(data.error); else if (this.stream) { this.faceCost = data.cost; this.pts = data.pts; this.see(data.p); this.faceSeen = !!data.p; } };
      h.onmessage = ({ data }) => {
        h.busy = false; if (data.error) return console.warn(data.error); if (!this.stream) return; this.cost = data.cost; this.handList = data.hands;
        const asp = v.videoWidth / v.videoHeight; this.hands.see(data.hands, asp, performance.now()); this.onHands?.(data.hands, asp, data.at); if (!this.faceSeen && this.hands.spot) this.on.hand(this.hands); this.onPoints?.(this.pts, this.f, data.hands);
      };
    }
    this.handWorker.busy = this.faceWorker.busy = false; this.faceAt = 0; this.pts = null; this.goneAt = performance.now(); const run = (this.run = {});
    const next = () => { if (this.run !== run) return; this.grab(); v.requestVideoFrameCallback(next); }; v.requestVideoFrameCallback(next);
  }
  stop() { this.run = null; this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; if (this.video) this.video.srcObject = null; this.here = false; this.f = null; this.hands.reset(); }
  // every camera picture goes to the hands; the face needs far fewer
  grab() {
    const v = this.video, at = performance.now(); if (v.readyState < 2) return;
    const send = async (w, extra) => { if (w.busy) return; w.busy = true; try { const frame = await createImageBitmap(v); w.postMessage({ frame, at, ...extra }, [frame]); } catch { w.busy = false; } };
    send(this.handWorker); if (at - this.faceAt > 75) { this.faceAt = at; send(this.faceWorker, { points: this.wantPoints }); }
  }
  see(p) {
    const v = this.video, now = performance.now();
    if (!p) { if (this.hands.spot && this.here) this.seenAt = now; if (this.here && now - this.seenAt > 900) { this.here = false; this.goneAt = now; this.f = null; this.on.leave(); } return; }
    const asp = v.videoWidth / v.videoHeight, [ax, ay] = p.a, [bx, by] = p.b;                       // outer eye corners
    const raw = { x: (ax + bx) / 2, y: (ay + by) / 2, size: Math.hypot((bx - ax) * asp, by - ay), roll: Math.atan2(by - ay, (bx - ax) * asp) * 57.3, smile: p.smile, closed: p.closed };
    const away = (now - this.goneAt) / 1000; this.seenAt = now;
    if (!this.here) { this.here = true; this.f = { ...raw }; this.base = raw.size; this.old = [[now, raw.size]]; this.on.arrive(away); }
    for (const k in raw) this.f[k] += (raw[k] - this.f[k]) * (k === 'closed' ? 0.7 : 0.45);
    this.old.push([now, this.f.size]); while (now - this.old[0][0] > 350) this.old.shift();
    const rush = this.f.size / this.old[0][1]; this.base += (this.f.size - this.base) * 0.004;
    this.on.face(this.f, { rush, near: this.f.size / this.base });
  }
}

export class Hearing {
  constructor(on, deaf) { this.on = on; this.deaf = deaf; this.floor = -60; this.level = -90; this.talk = 0; this.whistle = []; this.quiet = 0; this.loudAt = -1e9; this.usual = -45; }
  async start(given) {
    this.stream = given || (await navigator.mediaDevices.getUserMedia({ audio: ASK.mic, video: false }));
    const c = this.ctx = new AudioContext(); await c.resume(); const an = this.an = c.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0; c.createMediaStreamSource(this.stream).connect(an);   // not connected to the speakers
    this.td = new Float32Array(2048); this.fd = new Float32Array(1024); this.hz = c.sampleRate / 2048; this.born = performance.now(); this.timer = setInterval(() => this.hear(), 22);
  }
  stop() { clearInterval(this.timer); this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; this.ctx?.close(); this.ctx = null; this.talk = 0; this.whistle = []; }
  hear() {
    const now = performance.now(); this.an.getFloatTimeDomainData(this.td);
    let e = 0; for (const x of this.td.subarray(1024)) e += x * x; const db = 10 * Math.log10(e / 1024 + 1e-10), jump = db - this.level; this.level = db;
    if (this.deaf()) { this.whistle = []; return; }                                 // ignores her own voice
    const settling = now - this.born < 700; this.floor += (db - this.floor) * (db < this.floor ? 0.12 : settling ? 0.2 : 0.0025); if (settling) return;
    const over = db - this.floor;
    this.an.getFloatFrequencyData(this.fd);
    const bin = (f) => Math.round(f / this.hz); let pk = bin(150), tot = 0, speech = 0, high = 0; const pw = (i) => 10 ** (this.fd[i] / 10);
    for (let i = bin(150); i < bin(12000); i++) { const q = pw(i); if (i >= bin(3500)) high += q; if (i < bin(6000)) { tot += q; if (i < bin(3000)) speech += q; if (this.fd[i] > this.fd[pk]) pk = i; } }
    // a bang is sudden, broadband and clearly louder than you have been talking
    if (db > -26 && Math.max(jump, this.jump || 0) > 18 && over > 26 && high / (high + speech) > 0.35 && db > this.usual + 5 && now - this.loudAt > 2500) { this.loudAt = now; this.whistle = []; this.on.bang(); return; }
    this.jump = jump; if (over > 9) this.usual += (db - this.usual) * (db > this.usual ? 0.25 : 0.01);
    let near = 0; for (let i = pk - 2; i <= pk + 2; i++) near += pw(i); const f = pk * this.hz, pure = near / tot;
    if (over > 10 && pure > 0.82 && f > 650 && f < 4500) { const a = this.fd[pk - 1], b = this.fd[pk], c = this.fd[pk + 1]; this.whistle.push((pk + (0.5 * (a - c)) / (a - 2 * b + c || 1)) * this.hz); this.gap = 0; }
    else if (this.whistle.length && ++this.gap > 8) { const w = this.whistle; this.whistle = []; if (w.length >= 9) { this.talk = 0; this.on.whistle(w); } }
    if (over > 9 && speech / tot > 0.6 && !this.whistle.length) { this.talk += 0.022; this.quiet = 0; if (this.talk > 0.35 && !this.talking) { this.talking = true; this.on.talk(true); } }
    else { this.quiet += 0.022; if (this.quiet > 0.9) { if (this.talking) { this.talking = false; this.on.talk(false, this.talk); } this.talk = 0; } }
  }
}

// Turns what she senses into behaviour. `where(face)` gives yaw and pitch towards the person.
export function connect(life, voice, where, say, did) {
  let met = false, lastLean = 0, lastSmile = 0, closedFor = 0, pointing = 0, t0 = performance.now(), lonely; const after = (s, f) => setTimeout(f, s * 1000);
  const sing = (name, arg) => life.do('chirp', SONGS[name](arg));
  const idle = () => { clearTimeout(lonely); lonely = setTimeout(() => { if (!sight.here && sight.stream) { life.setMood('sleepy'); lonely = setTimeout(() => !sight.here && sight.stream && life.do('nap'), 60000); } }, 45000); };
  const sight = new Sight({
    arrive(away) { clearTimeout(lonely); lastSmile = performance.now() - 8000; life.wake(); life.setMood(away > 20 ? 'playful' : 'curious'); life.attention = 0.95; after(0.35, () => sing('hello')); if (away > 20) after(1.8, () => life.do(Math.random() < 0.5 ? 'flap' : 'hop')); after(14, () => sight.here && life.setMood('calm')); after(6, () => (life.attention = 0.75)); say('She can see you'); if (met && away > 3) did('away'); met = true; },
    leave() { life.release(); life.mimic = 0; life.setMood('curious'); after(1.2, () => !sight.here && sing('chips')); after(9, () => !sight.here && life.mood === 'curious' && life.setMood('calm')); idle(); say('She is looking for you'); },
    face(f, { rush, near }) {
      const now = performance.now(), dt = (now - t0) / 1000; t0 = now; if (now > pointing) { const w = where(sight.hands.interesting ? sight.hands.spot : f); life.lookAt(w.yaw, w.pitch); life.direct = false; }
      life.mimic = Math.abs(f.roll) > 9 ? clamp(-f.roll * 0.8, -26, 26) : 0;       // mirrors your head tilt
      if (Math.abs(f.roll) > 14) did('tilt');
      if (rush > 1.45 && now - lastLean > 4000) { lastLean = now; life.do('startle'); voice.on && voice.sing(SONGS.alarm(), 0.02); }
      else if (near > 1.4 && now - lastLean > 9000) { lastLean = now; life.setMood('curious'); life.do('tilt'); }
      if (f.smile > 0.55 && now - lastSmile > 14000) { lastSmile = now; did('smile'); sing(Math.random() < 0.5 ? 'warble' : 'chips'); }
      closedFor = f.closed > 0.5 ? closedFor + dt : 0; if (closedFor > 0.7) { closedFor = -6; after(0.5, () => life.slowBlink()); after(1.4, () => did('blink')); }   // a slow blink gets one back
    },
    hand(h) { if (performance.now() > pointing) { const w = where(h.spot); life.lookAt(w.yaw, w.pitch); } },
    rush() { life.do('startle'); voice.on && voice.sing(SONGS.alarm(), 0.02); },
    wave() { did('wave'); life.wake(); life.attention = 1; life.setMood('playful'); sing('hello'); after(1.1, () => life.do(Math.random() < 0.6 ? 'hop' : 'flap')); after(9, () => { life.attention = 0.75; if (life.mood === 'playful') life.setMood('calm'); }); },
    thumb() { did('thumb'); life.wake(); sing('warble'); },
    point(d) { const now = performance.now(), s = sight.hands.spot; if (now > pointing) { life.wake(); life.attention = 1; after(2.6, () => (life.attention = 0.75)); } pointing = now + 1300; const w = where({ x: s.x + d.x * 1.1, y: s.y + d.y * 1.1 }); life.direct = true; life.lookAt(w.yaw, w.pitch); },
    lost() { say('Camera disconnected'); },
  });
  const hearing = new Hearing({
    bang() { life.do('startle'); life.setMood('curious'); life.attention = 1; after(5, () => (life.attention = 0.75)); },
    whistle(curve) { after(1.6, () => did('whistle')); life.wake(); life.attention = 1; after(R(0.3, 0.6), () => sing('echo', curve)); after(6, () => (life.attention = 0.75)); },
    talk(on, length) {
      life.attention = on ? 0.97 : 0.75; if (on) { did('talk'); if (life.act?.name === 'nap') life.wake(); if (life.mood === 'sleepy') life.setMood('calm'); life.settle(); }
      else if (Math.random() < 0.65 || length > 4) after(R(0.25, 0.7), () => sing(length > 3 ? 'warble' : 'chips'));
    },
  }, () => voice.busy);
  return { sight, hearing };
}
