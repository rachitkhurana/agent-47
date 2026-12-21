import * as T from 'three';

// "Share her": the system share sheet where there is one, else a small panel. Nothing is stored and nothing is sent anywhere but where the visitor sends it.
const URL_ = 'https://rachitkhurana.github.io/agent-47/', SHOW = 'rachitkhurana.github.io/agent-47', TITLE = 'Agent 47, a budgie you can hold';
const TEXT = 'Meet Agent 47, a budgie who lives in your browser. Show her your hand and she climbs on.', e = encodeURIComponent;
const LINKS = [['x', 'X', `https://x.com/intent/post?text=${e(TEXT)}&url=${e(URL_)}`], ['whatsapp', 'WhatsApp', `https://wa.me/?text=${e(`${TEXT} ${URL_}`)}`], ['reddit', 'Reddit', `https://www.reddit.com/submit?url=${e(URL_)}&title=${e(TITLE)}`],
  ['linkedin', 'LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${e(URL_)}`], ['threads', 'Threads', `https://www.threads.net/intent/post?text=${e(`${TEXT} ${URL_}`)}`], ['facebook', 'Facebook', `https://www.facebook.com/sharer/sharer.php?u=${e(URL_)}`]];
const SAYS = ['I’m Agent 47. Come say hi.', 'Hold out your finger. I’ll climb on.', 'I live in a browser now. Visit me.', 'Show me your hand. Soft bites only.', 'I’m a budgie. You can hold me.', 'Come and meet me. I’ll be here.'];
const W = 1080, H = 1920, FONT = '-apple-system, BlinkMacSystemFont, system-ui, sans-serif';
const $ = (s) => document.querySelector(s), ga = (n, p) => window.gtag?.('event', n, p);
const screen = () => (document.body.classList.contains('in') ? 'with her' : 'start');

export function makeShare({ stage, bird, life, reach, hints }) {
  const pill = $('#sharePill'), box = el('div', { id: 'sharebox', role: 'dialog', 'aria-label': 'Share her', hidden: '' }), main = el('button', {}), snap = el('button', { class: 'snap' }), copy = el('button', { 'data-m': 'copy', class: 'again' }, 'Copy link'), grid = el('div', { class: 'links' });
  for (const [m, name, href] of LINKS) grid.append(el('a', { 'data-m': m, href, target: '_blank', rel: 'noopener' }, name));
  snap.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-8 9"/></svg>Share a photo for your story'; box.append(main, snap, grid, copy); const photo = el('div', { id: 'photobox', hidden: '' }), card = el('div', { role: 'dialog', 'aria-label': 'Her photo' }), img = el('img', { alt: 'A picture of Agent 47 with a speech bubble' }), note = el('p', { role: 'status' });
  const send = el('button', { class: 'go' }, 'Share'), save = el('button', {}, 'Save'), close = el('button', {}, 'Close'), row = el('div', { class: 'row' }); row.append(send, save, close); card.append(img, row, note); photo.append(card); document.body.append(box, photo);
  let from = null, file = null, url = '', how = 'with her';

  // the panel opens under the Share button, at the top right
  const put = (at) => {
    const r = at.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
    box.style.left = `${Math.round(Math.max(12, Math.min(innerWidth - w - 12, r.right - w)))}px`; box.style.top = `${Math.round(Math.min(innerHeight - h - 12, r.bottom + 10))}px`;
  };
  function closeBox(back = true) { if (box.hidden) return; box.hidden = true; if (back && from?.isConnected) from.focus({ preventScroll: true }); from = null; }
  function openBox(at) {                                                      // first row: the system sheet when there is one, else copy
    const native = !!navigator.share; from = at; main.dataset.m = native ? 'native' : 'copy'; main.textContent = native ? 'Share link' : 'Copy link'; copy.textContent = 'Copy link'; copy.hidden = !native; snap.hidden = !document.body.classList.contains('in');
    box.hidden = false; put(at); main.focus({ preventScroll: true });
  }

  async function go(where, at = document.activeElement) {
    how = where || screen();
    if (!box.hidden && from === at) return closeBox(); closePhoto(false); openBox(at);
  }
  box.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-m],.snap'); if (!b) return;
    if (b === snap) { closeBox(false); return takePhoto(); }
    ga('share_click', { method: b.dataset.m, screen: how });
    if (b.dataset.m === 'copy') { try { await navigator.clipboard.writeText(URL_); b.textContent = 'Link copied'; } catch { b.textContent = SHOW; } hints.did('share'); return; }
    if (b.dataset.m === 'native') { closeBox(); try { await navigator.share({ title: TITLE, text: TEXT, url: URL_ }); hints.did('share'); } catch { /* closed the sheet */ } return; }
    hints.did('share'); closeBox(false);
  });

  // the picture: her, rendered fresh in portrait, with a bubble and the address. The webcam, the viewfinder and your hand never reach it.
  function render() {
    const { renderer, scene, camera, controls } = stage, cam = new T.PerspectiveCamera(22, W / H, 0.01, 10), head = bird.getObjectByName('head'), hp = head.getWorldPosition(new T.Vector3()), mount = reach.feet.mount;
    const mid = mount.position.clone().add(new T.Vector3(0, 0.045, 0)), target = mid.clone().lerp(hp, 0.45), d = camera.position.clone().sub(controls.target);
    const az = Math.atan2(d.x, d.z) - mount.rotation.y, rel = Math.max(-1, Math.min(1, az)), el = Math.max(0.03, Math.min(0.4, Math.atan2(d.y, Math.hypot(d.x, d.z))));      // seen from the front-ish, like she faces you
    const ang = mount.rotation.y + rel, k = 0.8;
    cam.position.set(target.x + Math.sin(ang) * Math.cos(el) * k, target.y + Math.sin(el) * k, target.z + Math.cos(ang) * Math.cos(el) * k); cam.lookAt(target); cam.updateMatrixWorld(true);
    const shown = Object.values(reach.hands).map((h) => [h.g, h.g.visible]), size = renderer.getSize(new T.Vector2()), ratio = renderer.getPixelRatio(); for (const [g] of shown) g.visible = false;
    const at = (cm) => { const v = hp.clone().project(cm); return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H }; }, h0 = at(cam);
    cam.setViewOffset(W, H, h0.x - W * 0.5, h0.y - 730, W, H); cam.updateProjectionMatrix();                               // her head lands at the same spot every time
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.render(scene, cam);
    const out = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = out.getContext('2d'); g.drawImage(renderer.domElement, 0, 0);
    renderer.setPixelRatio(ratio); renderer.setSize(size.x, size.y, false); for (const [o, v] of shown) o.visible = v;
    compose(g, { x: W / 2, y: 730 }); return out;
  }
  function compose(g, hd) {
    g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    // bubble
    const say = SAYS[(Math.random() * SAYS.length) | 0]; g.font = `600 64px ${FONT}`;
    const wrap = (max) => { const out = []; let cur = ''; for (const w of say.split(' ')) { const t = cur ? `${cur} ${w}` : w; if (cur && g.measureText(t).width > max) { out.push(cur); cur = w; } else cur = t; } return [...out, cur]; };
    let lines = wrap(700); for (let m = 690; m > 300 && wrap(m).length === lines.length; m -= 10) lines = wrap(m);                // even lines, no lonely last word
    const tw = Math.max(...lines.map((l) => g.measureText(l).width)), bw = tw + 120, bh = lines.length * 78 + 80, bx = Math.max(60, Math.min(W - 60 - bw, hd.x - bw / 2 - 40)), by = hd.y - 190 - bh;
    g.save(); g.shadowColor = '#22322f40'; g.shadowBlur = 50; g.shadowOffsetY = 14; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(bx, by, bw, bh, 56); g.fill();
    const tx = Math.max(bx + 90, Math.min(bx + bw - 90, hd.x - 30)); g.beginPath(); g.moveTo(tx - 44, by + bh - 4); g.quadraticCurveTo(tx - 6, by + bh + 20, hd.x - 20, by + bh + 92); g.quadraticCurveTo(tx + 14, by + bh + 36, tx + 44, by + bh - 4); g.closePath(); g.fill(); g.restore();
    g.fillStyle = '#22322f'; lines.forEach((l, i) => g.fillText(l, bx + bw / 2, by + 40 + 64 + i * 78 - 14));
    // address and credit
    g.font = `600 46px ${FONT}`; const pw = g.measureText(SHOW).width + 110, py = 1424, px = (W - pw) / 2;
    g.save(); g.shadowColor = '#22322f40'; g.shadowBlur = 36; g.shadowOffsetY = 10; g.fillStyle = '#22322f'; g.beginPath(); g.roundRect(px, py, pw, 112, 56); g.fill(); g.restore();
    g.fillStyle = '#fff'; g.fillText(SHOW, W / 2, py + 72); g.font = `500 32px ${FONT}`; g.fillStyle = '#22322fcc'; g.fillText('Made by rachitkay.com', W / 2, py + 184);
  }
  async function takePhoto() {
    const c = render(), blob = await new Promise((r) => c.toBlob(r, 'image/png')); if (!blob) return; closePhoto(false);
    file = new File([blob], 'agent-47.png', { type: 'image/png' }); url = URL.createObjectURL(blob); img.src = url; note.textContent = '';
    send.hidden = !(navigator.canShare && navigator.canShare({ files: [file] })); photo.hidden = false; (send.hidden ? save : send).focus({ preventScroll: true }); return blob;
  }
  function closePhoto(back = true) { if (photo.hidden) return; photo.hidden = true; img.removeAttribute('src'); url && URL.revokeObjectURL(url); url = ''; if (back) pill.focus({ preventScroll: true }); }
  send.onclick = async () => { try { await navigator.share({ files: [file], text: TEXT, url: URL_ }); ga('photo_share', { result: 'shared' }); hints.did('share'); closePhoto(); } catch (err) { if (err.name === 'AbortError') ga('photo_share', { result: 'cancelled' }); else note.textContent = 'Couldn’t share it. Try Save.'; } };
  save.onclick = () => { const a = Object.assign(document.createElement('a'), { href: url, download: 'agent-47.png' }); document.body.append(a); a.click(); a.remove(); note.textContent = 'Saved. Post it with the link.'; ga('photo_share', { result: 'saved' }); hints.did('share'); };
  close.onclick = () => closePhoto(); photo.addEventListener('pointerdown', (ev) => { if (ev.target === photo) closePhoto(); });

  addEventListener('keydown', (ev) => { if (ev.key !== 'Escape') return; if (!photo.hidden) closePhoto(); else closeBox(); });
  addEventListener('pointerdown', (ev) => { if (!box.hidden && !box.contains(ev.target) && !ev.target.closest('#sharePill,#askShare')) closeBox(false); }, true);
  pill.onclick = () => go(screen(), pill);
  $('#askShare').onclick = (ev) => { hints.skip(); go('hint', pill); }; $('#askNo').onclick = () => hints.skip();
  return { go, takePhoto, render, closeBox, closePhoto };
}

function el(tag, attrs = {}, text = '') { const n = document.createElement(tag); for (const k in attrs) n.setAttribute(k, attrs[k]); n.textContent = text; return n; }
