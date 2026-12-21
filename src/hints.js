import { Vector3 } from 'three';

// Small invitations in the empty space around her. What you have done is remembered only until the page closes.
// when: is it possible right now. hold: how long a touch must last to count, in ms.
const HINTS = {
  hand: { say: 'Show her your hand', more: 'Open, facing the camera. Hold it there for a second.', done: 'She sees it. Now go slowly.', when: (s) => s.touch },
  beak: { say: 'Offer her a fingertip', more: 'Right in front of her beak.', done: 'Soft bites only. She likes you.', when: (s) => s.touch && !s.ride },
  head: { say: 'Scratch the top of her head', more: 'Slowly. You’ll know when it’s good.', done: 'That’s the spot.', when: (s) => s.touch && !s.ride },
  chest: { say: 'Stroke her chest', more: 'One fingertip on the blue feathers.', done: 'She felt that.', when: (s) => s.touch && !s.ride },
  foot: { say: 'Touch her feet', more: 'See what happens.', done: 'Her foot goes on top. Her rules.', when: (s) => s.touch && !s.ride },
  climb: { say: 'She can climb onto your finger', more: 'Hold it sideways at her lower belly, then wait.', done: 'You’re her perch now. Move slowly.', when: (s) => s.touch && !s.ride },
  peek: { say: 'Now try to leave with her', more: 'Carry her out of the picture, left, right or down.', done: 'Don’t worry. She knows the way back.', when: (s) => s.ride },
  home: { say: 'Want to put her back?', more: 'Bring your finger to the branch and hold still.', done: 'Home again.', when: (s) => s.ride },
  wave: { say: 'Wave at her', more: 'It’s only polite.', done: 'She says hi.', when: (s) => s.camera && !s.ride },
  smile: { say: 'Smile at her', more: 'She’s watching your face.', done: 'That got you a song.', when: (s) => s.camera },
  tilt: { say: 'Tilt your head', more: 'Now watch hers.', done: 'Copycat.', when: (s) => s.camera && !s.ride },
  blink: { say: 'Give her a slow blink', more: 'Close your eyes for a second, then look.', done: 'She blinked back.', when: (s) => s.camera && !s.ride },
  thumb: { say: 'Give her a thumbs up', more: 'She takes compliments well.', done: 'She already knew.', when: (s) => s.camera && !s.ride },
  away: { say: 'Walk away for a bit', more: 'Then come back.', done: 'She noticed.', when: (s) => s.camera && !s.ride },
  talk: { say: 'Say something to her', more: 'She goes quiet when you talk.', done: 'She’s listening.', when: (s) => s.mic },
  whistle: { say: 'Whistle her a tune', more: 'Short ones are easier to copy.', done: 'Her version’s better.', when: (s) => s.mic },
  camera: { say: 'She can’t see you yet', more: 'Turn on Camera below, then show her your hand.', done: 'There you are.', when: (s) => !s.camera },
  sound: { say: 'She has a lot to say', more: 'Turn on Sound below.', done: 'Now you can hear her.', when: (s) => !s.sound },
  look: { say: 'Drag to look around her', more: 'She doesn’t have a bad side.', done: 'See?', when: (s) => !s.ride },
  nap: { say: 'Let her sleep for a while', more: 'Press Nap. Press it again to wake her.', phone: 'Swipe up below and press Nap.', done: 'Shh.', when: (s) => !s.ride },
};
const HOLD = { nibble: ['beak', 600], scritch: ['head', 700], stroke: ['chest', 900], foot: ['foot', 1600], ride: ['climb', 500], away: ['peek', 0] };   // a foot on the way to climbing is not a foot touch
// The one ask: after a few minutes with her, once per visit. It sits under the Share button, which glows for a moment.
const ASK = { say: 'Show someone Agent 47?', more: 'She’d love a few more visitors.', done: 'Thank you. She’s shy, but pleased.' }, WHILE = 150000, H = (k) => (k === 'share' ? ASK : HINTS[k]);
const STAY = 20000, REPLY = 3800, REST = [4000, 8000], FADE = 300;

export function makeHints({ reach, senses, camera, life }) {
  const el = document.querySelector('#hint'), [title, more] = el.children, done = new Set(), v = new Vector3(); let now = null, last = '', side = '', until = 0, phase = 'rest', on = false, held = '', heldAt = 0, ended = false, awake = 0, tick = 0;
  const state = () => ({ camera: senses.camera.ready, mic: senses.mic.ready, sound: senses.sound.ready, touch: senses.camera.ready && reach.on, ride: ['climb', 'ride'].includes(reach.feet.mode) });
  const rest = (t, ms) => { phase = 'rest'; now = null; until = t + ms; el.classList.remove('on'); };

  // where she is on screen, with some air around her
  const her = () => { const at = (y) => { reach.feet.mount.localToWorld(v.set(life.x * 0.01, y, 0)).project(camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; }, [x, top] = at(0.1), [, low] = at(0), r = (low - top) * 0.42; return { l: x - r, r: x + r, t: top - 12, b: low + 12 }; };
  const hits = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  function place() {
    if (innerWidth <= 760) { el.style.cssText = ''; el.dataset.side = 'left'; return true; }                     // small screens: the stylesheet has one spot
    const w = el.offsetWidth, h = el.offsetHeight, finder = document.querySelector('#finder').getBoundingClientRect(), edge = Math.max(32, innerWidth * 0.06), low = Math.max(innerHeight * 0.4, finder.width ? finder.bottom + 36 : 0), me = her();
    const spots = [['left', edge, innerHeight * 0.2], ['left low', edge, innerHeight * 0.42], ['right', innerWidth - edge - w, low], ...(finder.width ? [] : [['right high', innerWidth - edge - w, innerHeight * 0.2]])].filter(([, x, y]) => y + h < innerHeight * 0.72 && !hits({ l: x, r: x + w, t: y, b: y + h }, me));
    const s = spots.filter(([n]) => n !== side), pick = s.length ? s : spots; if (!pick.length) return false; const [n, x, y] = pick[(Math.random() * pick.length) | 0]; side = n; el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`; return true;
  }
  // the ask: top right under the Share button, beside the camera view if it is open
  function corner() {
    el.classList.toggle('top', innerWidth > 760); if (innerWidth <= 760) { el.style.cssText = ''; return; }
    const f = document.querySelector('#finder').getBoundingClientRect(), x = (f.width ? f.left : innerWidth) - 16 - el.offsetWidth; el.style.left = `${Math.round(x)}px`; el.style.top = '64px';
  }
  const glow = () => { const b = document.querySelector('#sharePill'); b.classList.add('glow'); setTimeout(() => b.classList.remove('glow'), 6000); };
  const write = (a, b) => { title.textContent = a; more.textContent = b; };
  function next(t) {
    const s = state(); if (awake >= WHILE && !done.has('share')) { done.add('share'); now = 'share'; write(ASK.say, ASK.more); el.classList.add('ask'); corner(); phase = 'show'; until = t + STAY; glow(); return el.classList.add('on'); }
    el.classList.remove('ask', 'top'); const open = Object.keys(HINTS).filter((k) => !done.has(k) && HINTS[k].when(s)); let pool = open.filter((k) => k !== last); if (!pool.length) pool = open;
    if (s.touch && open.includes('hand')) pool = ['hand']; else if (open.includes('camera') && !last) pool = ['camera']; else if (s.ride) { const r = pool.filter((k) => k === 'peek' || k === 'home'); if (r.length) pool = r; }   // what makes sense first
    if (!pool.length) { if (ended || s.ride || !s.camera || Object.keys(HINTS).some((k) => k !== 'sound' && k !== 'camera' && !done.has(k) && !['talk', 'whistle'].includes(k))) return rest(t, 3000); ended = true; write('You know all her tricks now', 'Stay as long as you like.'); now = 'end'; }
    else { now = pool[(Math.random() * pool.length) | 0]; write(HINTS[now].say, (innerWidth <= 760 && HINTS[now].phone) || HINTS[now].more); }
    if (!place()) return rest(t, 1500); if (now !== 'end') last = now; phase = 'show'; until = t + (now === 'end' ? 9000 : STAY); el.classList.add('on');
  }

  const api = {
    done, get now() { return now; }, get phase() { return phase; },
    begin(t = performance.now()) { on = true; until = t + 1500; tick = t; },
    get awake() { return awake; }, set awake(ms) { awake = ms; },
    skip(t = performance.now()) { done.add('share'); if (now === 'share') rest(t, 2500); },
    did(id, t = performance.now()) {
      if (!H(id) || (done.has(id) && id !== 'share')) return; if (id === 'share' && now !== 'share') { done.add('share'); return; } done.add(id); if (id !== 'hand' && HOLD_IDS.has(id)) done.add('hand'); if (id === 'climb' || id === 'peek') done.add('climb');
      if (now === id && phase === 'show') { phase = 'swap'; until = t + FADE; el.classList.remove('on'); }           // she did it: answer, then move on
    },
    update(t = performance.now()) {
      const f = reach.feel.state; if (f !== held) { held = f; heldAt = t; } const h = HOLD[f]; if (h && t - heldAt >= h[1]) api.did(h[0], t); if (reach.feet.mode === 'down') api.did('home', t);
      if (Object.values(reach.hands).some((x) => x.real && x.shown > 0.9)) api.did('hand', t);
      if (!on) return; const dt = Math.min(250, t - tick); tick = t; if (!document.hidden) awake += dt;     // only time spent looking at her
      if (phase === 'show' && now !== 'end') { if (now !== 'share' && !HINTS[now].when(state())) rest(t, 1200); else if (now !== 'share' && innerWidth > 760) { const r = el.getBoundingClientRect(); if (hits({ l: r.left, r: r.right, t: r.top, b: r.bottom }, her())) { last = ''; rest(t, 900); } } }   // no longer possible, or she is in the way
      if (t < until) return;
      if (phase === 'swap') { write(H(now).done, ''); el.classList.remove('ask', 'top'); phase = 'reply'; until = t + REPLY; el.classList.add('on'); } else if (phase === 'rest') next(t); else rest(t, phase === 'reply' ? 2500 : REST[0] + Math.random() * (REST[1] - REST[0]));
    },
  };
  return api;
}
const HOLD_IDS = new Set(Object.values(HOLD).map((x) => x[0]));
