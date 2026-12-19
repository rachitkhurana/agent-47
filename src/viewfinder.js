// Mirrored webcam preview with an optional drawing of what she tracks. Display only: nothing is saved.
const $ = (s) => document.querySelector(s), pref = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };

export function makeViewfinder(sight, reach) {
  const box = $('#finder'), frame = $('#frame'), cv = $('#track'), g = cv.getContext('2d'), read = $('#read'), bT = $('#showTrack'), bV = $('#showView'), bH = $('#showHand');
  let view = pref('a47.view', true), track = pref('a47.track', true), on = false;
  reach.on = pref('a47.hand', true); bH.onclick = () => { reach.on = !reach.on; keep('a47.hand', reach.on); paint(); };
  const clear = (t) => { g.clearRect(0, 0, cv.width, cv.height); read.textContent = t; };
  const paint = () => {
    box.hidden = !on; box.classList.toggle('closed', !view); bT.hidden = !view;
    bV.textContent = view ? 'Hide camera' : 'Show camera'; bV.setAttribute('aria-expanded', view); bT.textContent = track ? 'Hide tracking' : 'Show tracking';
    bH.textContent = reach.on ? 'Hide hand' : 'Show hand';
    cv.hidden = read.hidden = !track; sight.wantPoints = on && view && track; clear('Looking for you');
  };
  bV.onclick = () => { view = !view; keep('a47.view', view); paint(); };
  bT.onclick = () => { track = !track; keep('a47.track', track); paint(); };

  sight.onPoints = (pts, f, hands) => {
    if (!sight.wantPoints) return;
    if (!pts && !hands.length) return clear('Looking for you');
    const r = Math.min(devicePixelRatio, 2), w = frame.clientWidth * r, h = frame.clientHeight * r;
    if (cv.width !== Math.round(w) || cv.height !== Math.round(h)) { cv.width = Math.round(w); cv.height = Math.round(h); }
    g.clearRect(0, 0, w, h);
    for (const { pts: q } of hands) { g.strokeStyle = '#ffa14d'; g.lineWidth = 2 * r; g.lineCap = 'round'; g.beginPath(); for (const [a, b] of sight.bones) { g.moveTo(q[a * 2] * w, q[a * 2 + 1] * h); g.lineTo(q[b * 2] * w, q[b * 2 + 1] * h); } g.stroke(); g.fillStyle = '#fff'; for (let i = 0; i < 21; i++) { g.beginPath(); g.arc(q[i * 2] * w, q[i * 2 + 1] * h, 1.8 * r, 0, 7); g.fill(); } }
    const seen = sight.hands.label, cm = Math.round(reach.feel.near * 100), hand = reach.on && reach.feel.tip && (seen === 'hand' || cm < 8) ? (cm < 1 ? 'touching her' : `hand ${cm} cm from her`) : seen === 'hand' ? 'hand up' : seen; if (!pts) { read.textContent = hand ? hand[0].toUpperCase() + hand.slice(1) : ''; return; }
    const X = (i) => pts[i * 2] * w, Y = (i) => pts[i * 2 + 1] * h;
    g.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < pts.length / 2; i += 2) g.fillRect(X(i) - r * 0.4, Y(i) - r * 0.4, r * 0.8, r * 0.8);
    g.strokeStyle = '#7fe3ff'; g.lineWidth = 1.3 * r; g.lineCap = 'round'; g.beginPath(); for (const [a, b] of sight.lines) { g.moveTo(X(a), Y(a)); g.lineTo(X(b), Y(b)); } g.stroke();
    // the point between your eyes that she looks at
    const x = (X(33) + X(263)) / 2, y = (Y(33) + Y(263)) / 2; g.strokeStyle = '#ffd84d'; g.lineWidth = 1.6 * r; g.beginPath(); g.arc(x, y, 6 * r, 0, 7); g.stroke();
    if (f) { const t = Math.round(f.roll); read.textContent = [Math.abs(t) > 2 ? `Tilt ${Math.abs(t)}° ${t > 0 ? 'left' : 'right'}` : 'Head level', f.closed > 0.5 ? 'eyes closed' : f.smile > 0.55 ? 'smiling' : '', hand].filter(Boolean).join(', '); }
  };
  return {
    open() { on = true; const v = sight.video; if (v.parentNode !== frame) frame.prepend(v); frame.style.aspectRatio = `${v.videoWidth || 4} / ${v.videoHeight || 3}`; paint(); },
    close() { on = false; paint(); },
  };
}
