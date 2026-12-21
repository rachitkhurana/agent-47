import { beat } from './life.js';

// ?wings: sliders that take over her wings, to look at the feathers and the wingbeat slowly.
const WING = ['spread', 'lift', 'fold', 'twist'], SIDES = ['', 'L', 'R'];
const SLIDERS = [['spread', 'Open', 0, 1, 0.01, 1], ['lift', 'Raise', -90, 90, 1, 0], ['fold', 'Wrist fold', 0, 1, 0.01, 0], ['twist', 'Twist', -40, 40, 1, 0]];

export function openWings(life) {
  const v = Object.fromEntries(SLIDERS.map(([k, , , , , d]) => [k, d])), s = { hold: true, beat: false, phase: 0, hz: 0.5, play: false };
  const box = document.createElement('aside'); box.id = 'wings';
  box.innerHTML = `<style>#wings{position:fixed;top:56px;right:12px;z-index:3;width:250px;padding:14px 16px;border-radius:18px;background:#ffffffb3;backdrop-filter:blur(14px);box-shadow:0 6px 24px #22322f1f;font-size:13px}
#wings b{display:block;margin-bottom:10px;font-size:15px}#wings label{display:grid;grid-template-columns:1fr auto;gap:4px;margin:10px 0}#wings input[type=range]{grid-column:1/3;width:100%;accent-color:#22322f}
#wings output{font-variant-numeric:tabular-nums;color:#40534f}#wings .row{display:flex;gap:6px;margin-top:12px}#wings button{flex:1;padding:8px;border-radius:10px;background:#22322f14}#wings button[aria-pressed=true]{background:#22322f;color:#fff}
#wings hr{border:0;border-top:1px solid #22322f1a;margin:12px 0}</style><b>Her wings</b>
<div class="row" style="margin-top:0"><button data-t="hold">Hold pose</button><button data-t="beat">Wingbeat</button></div><div id="wing-pose"></div><hr><div id="wing-beat"></div>`;
  const slider = (into, k, label, min, max, step, get, set) => {
    const l = document.createElement('label'), out = document.createElement('output'), r = Object.assign(document.createElement('input'), { type: 'range', min, max, step, value: get() });
    const show = () => (out.textContent = (+r.value).toFixed(step < 1 ? 2 : 0)); r.oninput = () => { set(+r.value); show(); }; show(); l.append(label, out, r); into.append(l); return { r, show };
  };
  const pose = box.querySelector('#wing-pose'), bt = box.querySelector('#wing-beat'), ui = {};
  for (const [k, label, min, max, step] of SLIDERS) ui[k] = slider(pose, k, label, min, max, step, () => v[k], (x) => (v[k] = x));
  const ph = slider(bt, 'phase', 'Wingbeat moment (0 = top)', 0, 1, 0.01, () => s.phase, (x) => { s.phase = x; s.play = false; sync(); });
  slider(bt, 'hz', 'Speed when playing (beats/s)', 0.1, 9, 0.1, () => s.hz, (x) => (s.hz = x));
  const ctl = document.createElement('div'); ctl.className = 'row'; ctl.innerHTML = '<button data-t="play">Play</button><button data-a="flap">Real flap</button><button data-a="stretch">Stretch</button><button data-a="quiver">Quiver</button>'; bt.append(ctl);
  const sync = () => { for (const b of box.querySelectorAll('[data-t]')) b.setAttribute('aria-pressed', s[b.dataset.t]); pose.style.opacity = s.beat ? 0.45 : 1; };
  box.onclick = (e) => {
    const t = e.target.dataset.t, a = e.target.dataset.a;
    if (t) { s[t] = !s[t]; if (t === 'beat' || t === 'play') s.hold = true; if (t === 'play' && s.play) s.beat = true; sync(); }
    if (a) { s.hold = s.play = false; sync(); life.do(a); }
  };
  document.body.append(box); sync();

  const rig = life.rig, apply = rig.apply; let last = performance.now();
  rig.apply = function (c) {
    const now = performance.now(), dt = (now - last) / 1000; last = now;
    if (s.play) { s.phase = (s.phase + dt * s.hz) % 1; ph.r.value = s.phase; ph.show(); }
    if (s.hold) {
      for (const k of WING) for (const S of SIDES) c[k + S] = 0;
      if (s.beat) { const b = beat(s.phase); c.spread = v.spread + b.spread; c.lift = b.lift; c.fold = b.fold; c.twist = b.twist; }
      else for (const k of WING) c[k] = v[k];
    }
    apply.call(rig, c);
  };
}
