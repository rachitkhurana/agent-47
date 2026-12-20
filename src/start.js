// The first screen. One button asks for everything she needs, in one go.
const $ = (s) => document.querySelector(s);
export const ASK = { camera: { width: 640, height: 480, frameRate: 30 }, mic: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } };

// Moves her aside while the first screen is up, then lets her glide to the middle.
export function makeAside(camera) {
  let k = 1, leaving = false, up = 0;
  return { lift: 0, go() { leaving = true; }, update(dt) {                          // lift: pixels she moves up to make room for the phone sheet
    const was = up; up += (this.lift - up) * (1 - Math.exp(-dt * 11)); if (Math.abs(this.lift - up) < 0.3) up = this.lift;
    if (!k && !up) return was ? camera.clearViewOffset() : undefined; if (leaving) k = Math.max(0, k - dt / 0.9); if (!k && !up) return camera.clearViewOffset();
    const e = k * k * (3 - 2 * k), w = innerWidth, h = innerHeight, wide = w > 760; camera.setViewOffset(w, h, wide ? -0.15 * w * e : 0, (wide ? 0 : 0.2 * h * e) + up, w, h);
  } };
}

// Resolves with what the visitor allowed: { camera, mic: MediaStream or an error, sound }.
export function openStart(voice) {
  const box = $('#start'), go = $('#go'); go.disabled = false; go.textContent = 'Say hello';
  return new Promise((done) => {
    $('#start form').onsubmit = async (e) => {
      e.preventDefault(); if (go.disabled) return; const want = Object.fromEntries([...box.querySelectorAll('input')].map((i) => [i.name, i.checked])), got = { sound: want.sound };
      go.disabled = true; if (want.sound) voice.start().catch(() => {});              // sound has to begin inside the click
      const kinds = []; for (const n of ['camera', 'mic']) if (want[n]) { if ((await allowed(n)) === 'denied') got[n] = new DOMException('', 'NotAllowedError'); else kinds.push(n); }
      const ask = async (list) => { const s = await navigator.mediaDevices.getUserMedia({ video: list.includes('camera') && ASK.camera, audio: list.includes('mic') && ASK.mic }); if (list.includes('camera')) got.camera = new MediaStream(s.getVideoTracks()); if (list.includes('mic')) got.mic = new MediaStream(s.getAudioTracks()); };
      if (kinds.length) {
        go.textContent = 'Waiting for your OK';
        try { await ask(kinds); } catch (err) {
          if (kinds.length > 1 && err.name !== 'NotAllowedError') for (const n of kinds) await ask([n]).catch((x) => (got[n] = x)); else for (const n of kinds) got[n] = err;   // no webcam should not cost her the mic
        }
      }
      box.inert = true; box.classList.add('gone'); document.body.classList.add('in'); setTimeout(() => box.remove(), 700); done(got);
    };
  });
}
const allowed = async (n) => { try { return (await navigator.permissions.query({ name: n === 'mic' ? 'microphone' : n })).state; } catch { return 'prompt'; } };
