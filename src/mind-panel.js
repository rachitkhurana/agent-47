import { ACTIONS, MOODS, describe, banned, bannedMoods } from './situation.js';
import { SONGS } from './voice.js';

// Test bench for her trained mind: make something happen, see what she decides, watch her do it.
const EVENTS = [['You', { arrived: 'Come home', left: 'Walk away', wave: 'Wave', smile: 'Smile', blink: 'Slow blink', lean: 'Lean in', tiltHead: 'Tilt my head', thumb: 'Thumbs up', point: 'Point' }], ['Touch', { scritch: 'Scratch her head', scritched: 'Stop scratching', fingerBeak: 'Finger at beak', fingerFeet: 'Finger at feet' }], ['Sound', { whistle: 'Whistle', talking: 'Talk', stopped: 'Stop talking', bang: 'Loud bang' }], ['Scary', { grab: 'Grab fast', lunge: 'Lunge' }], ['Quiet', { nothing: 'Nothing happens' }]];
const SAY = { preen: 'tidies her feathers', ruffle: 'ruffles and shakes', stretch: 'stretches a wing', flap: 'flaps her wings', hop: 'hops along', tilt: 'tilts her head at you', hello: 'sings hello', call: 'calls out for you', warble: 'warbles', chirp: 'chirps', murmur: 'mutters quietly', freeze: 'freezes', bow: 'bows for a scratch', nap: 'goes to sleep', watch: 'just watches', nibble: 'softly bites your finger', climb: 'climbs onto your finger' };
const FEEL = { tired: 'Tired', lonely: 'Lonely', scared: 'Scared', bored: 'Bored', loving: 'Loving' }, LOOK = { wary: 'curious', lonely: 'calm', affectionate: 'calm' };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const draw = (p) => { let r = Math.random() * Object.values(p).reduce((a, b) => a + b, 0); for (const k in p) if ((r -= p[k]) <= 0) return k; return Object.keys(p)[0]; };
const allowed = (p, no) => { const e = Object.entries(p).filter(([k]) => !no.has(k)), z = e.reduce((s, [, v]) => s + v, 0) || 1; return Object.fromEntries(e.map(([k, v]) => [k, v / z])); };

export function openMind(life) {
  const doIt = {
    hello: () => life.do('chirp', SONGS.hello()), call: () => life.do('chirp', SONGS.hello()), warble: () => life.do('chirp', SONGS.warble()), chirp: () => life.do('chirp', SONGS.chips()), murmur: () => life.do('chirp', SONGS.murmur()),
    freeze: () => life.do('startle'), bow: () => { life.scritch(); life.scritchUntil = life.t + 3.5; },
    watch: () => { life.wake(); life.lookAt(0, 0); life.attention = 1; }, nibble: () => { life.nibble({ yaw: 0, pitch: -12, lean: 9 }); setTimeout(() => (life.bite = null), 3500); }, climb: () => doIt.watch(),
  };
  const h = new Date().getHours(), tired = h >= 22 || h < 6 ? 2 : h >= 19 ? 1 : 0;
  let last = [], busy = false, here = true; life.auto = false;                      // in this bench she moves only when her mind says so
  document.head.append(el('style', { textContent: `
#mind{position:fixed;left:16px;top:16px;bottom:16px;width:300px;box-sizing:border-box;padding:16px;overflow:auto;border-radius:18px;background:#ffffffb8;backdrop-filter:blur(18px);display:flex;flex-direction:column;gap:14px;line-height:1.35}
#mind>*{flex-shrink:0}#answer{position:sticky;top:0;z-index:1;box-shadow:0 4px 16px #22322f1f}
#mind h2{font-size:12px;font-weight:600;margin:0 0 6px;opacity:.7}#mind .row{display:flex;flex-wrap:wrap;gap:4px}#mind button{background:#ffffffb0;padding:8px 10px}#mind button:hover{background:#fff}
#mind form{display:flex;gap:6px}#mind input[type=text]{flex:1;min-width:0;font:inherit;color:inherit;border:1px solid #22322f40;border-radius:10px;padding:9px 10px;background:#fff}
#mind label{display:grid;grid-template-columns:58px 1fr 64px;gap:8px;align-items:center;padding:3px 0}#mind input[type=range]{width:100%;accent-color:#2f7fa8}#mind output{font-variant-numeric:tabular-nums;text-align:right}
#answer{padding:12px;border-radius:12px;background:#fff;min-height:128px}#answer strong{display:block;font-size:16px;margin-bottom:2px}#answer p{margin:0 0 8px}#answer .bar{display:grid;grid-template-columns:62px 1fr 34px;gap:8px;align-items:center;padding:2px 0;font-size:12px}#answer i{display:block;height:6px;border-radius:3px;background:#2f7fa8;transform-origin:left}#answer small{display:block;margin-top:8px;opacity:.7;word-break:break-word}
body.minding nav{left:316px}body.minding #mood,body.minding #do{display:none}@media(max-width:760px){#mind{top:auto;left:8px;right:8px;width:auto;bottom:8px;height:46vh}body.minding nav{display:none}}` }));
  const answer = el('div', { id: 'answer' }, el('strong', { textContent: 'Make something happen' }), el('p', { textContent: 'She will decide what to do.' })); answer.setAttribute('role', 'status');
  const inputs = {}, slider = (key, name, max, value, show) => { const o = el('output'), i = (inputs[key] = el('input', { type: 'range', min: 0, max, value })); i.oninput = () => (o.textContent = show(+i.value)); i.oninput(); return el('label', {}, name, i, o); };
  const clock = (h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`, much = (v) => ['No', 'A bit', 'Yes', 'Very'][v], MINS = [0.5, 2, 5, 15, 30, 60, 120, 240], time = (i) => (MINS[i] < 1 ? 'Just now' : MINS[i] < 60 ? `${MINS[i]} min` : `${MINS[i] / 60} h`);
  const ask = async (event, say) => {
    if (busy) return; busy = true; const v = (k) => +inputs[k].value, hour = v('hour'), fright = ['bang', 'grab', 'lunge'].includes(event);
    if (event === 'arrived') here = true; else if (event === 'left') here = false; else if (!['bang', 'nothing'].includes(event)) here = true;
    const s = { hour, light: hour >= 22 || hour < 6 ? 'dim' : 'bright', here, close: here && ['scritch', 'scritched', 'lean', 'lunge', 'fingerBeak', 'fingerFeet'].includes(event), mins: ['arrived', 'left'].includes(event) ? 0.2 : MINS[v('mins')], event, say, ago: 0, last, feel: Object.fromEntries(Object.keys(FEEL).map((k) => [k, v(k)])) };
    if (fright) Object.assign(s.feel, { scared: 3, loving: 0 });
    const text = describe(s);
    try {
      const r = await fetch('/brain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, moods: Object.keys(MOODS), actions: Object.keys(ACTIONS) }) }); if (!r.ok) throw Error(r.status);
      const j = await r.json(), acts = allowed(j.action, banned(s)), mood = draw(allowed(j.mood, bannedMoods(s))), act = draw(acts);
      life.release(); life.setMood(LOOK[mood] || mood); (doIt[act] || (() => life.do(act)))(); last = [last.at(-1), act].filter(Boolean);
      const top = Object.entries(acts).sort((a, b) => b[1] - a[1]).slice(0, 4);
      answer.replaceChildren(el('strong', { textContent: `She ${SAY[act]}` }), el('p', { textContent: `Feeling ${mood}${act === 'climb' ? '. She needs your finger for that: turn on Camera and hold one at her lower belly' : ''}` }), ...top.map(([k, p]) => { const i = el('i'); i.style.transform = `scaleX(${p})`; return el('div', { className: 'bar' }, k, i, `${Math.round(100 * p)}%`); }), el('small', { textContent: `What she was told: ${text} (${j.ms} ms)` }));
    } catch (e) { console.warn(e); answer.replaceChildren(el('strong', { textContent: 'Her mind is not running' }), el('p', { textContent: 'It runs on your own computer, not on this site. Start mind/serve.py there, then try again.' })); }
    busy = false;
  };
  const words = el('input', { type: 'text', maxLength: 80, placeholder: 'hey baby, so ja, gaana gao' }); words.setAttribute('aria-label', 'Say something to her');
  const form = el('form', {}, words, el('button', { textContent: 'Say' })); form.onsubmit = (e) => { e.preventDefault(); const t = words.value.trim().toLowerCase().replace(/["?!.]+/g, ''); if (t) ask('say', t); };
  const panel = el('section', { id: 'mind' }, answer, el('div', {}, el('h2', { textContent: 'Say something to her' }), form),
    ...EVENTS.map(([name, list]) => el('div', {}, el('h2', { textContent: name }), el('div', { className: 'row' }, ...Object.entries(list).map(([k, t]) => el('button', { textContent: t, onclick: () => ask(k) }))))),
    el('div', {}, el('h2', { textContent: 'How she feels' }), ...Object.entries(FEEL).map(([k, n]) => slider(k, n, 3, k === 'tired' ? tired : 0, much))),
    el('div', {}, el('h2', { textContent: 'When' }), slider('hour', 'Time', 23, new Date().getHours(), clock), slider('mins', 'For', MINS.length - 1, 3, time)),
    el('button', { textContent: 'Forget what she just did', onclick: () => { last = []; } }));
  panel.setAttribute('aria-label', 'Test her mind'); document.body.append(panel); document.body.classList.add('minding');
}
