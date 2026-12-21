// Steps one move frame by frame (the clock is ours, not the page's) from front and back, tiles contact sheets, plots one flap cycle. Pictures go to renders. node tools/motion-test.mjs
// URL=http://127.0.0.1:4754/ MOVES=flap,quiver node tools/motion-test.mjs   (MOVES: optional filter)
import { chromium } from 'playwright';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const url = process.env.URL || 'http://127.0.0.1:4747/', R = new URL('../renders/', import.meta.url).pathname, FF = '/opt/homebrew/bin/ffmpeg';
const VIEWS = { front: [0, 8, 0.85, 0.04], back: [180, 14, 0.85, 0.04], side: [80, 8, 0.85, 0.04], leg: [140, -25, 0.4, 0.015] };
// [move, sheet, start s, step s, frames, columns]; flap-end starts relative to the end of the last burst
const SHEETS = [['flap', 'start', 0.04, 1 / 60, 24, 8], ['flap', 'mid', 0.6, 1 / 72, 24, 8], ['flap', 'end', -0.1, 1 / 60, 24, 8], ['quiver', 'a', 0.1, 1 / 60, 16, 8], ['stretch', 'a', 0.1, 0.17, 24, 8], ['shoulders', 'a', 0, 0.09, 24, 8]];
const only = process.env.MOVES?.split(','), b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] }), errs = [];
const p = await b.newPage({ viewport: { width: 700, height: 700 } });
await p.addInitScript(() => { let a = +(window.SEED || 11); Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(`${url}?plain`); await p.addStyleTag({ content: 'body *{visibility:hidden}canvas{visibility:visible}' }); await p.waitForFunction(() => window.agent47, null, { timeout: 60000 });
await p.evaluate(() => {
  const { stage, life, reach } = agent47; stage.renderer.setAnimationLoop(null); life.auto = false; window.log = [];
  window.run = (move, t0, dt, n, view, shotEnd) => {
    life.act = null; life.do(move); const T = life.act.T, out = [], [a, e, d, y, x = 0] = view, s = Math.PI / 180; let t = 0;
    const adv = (to) => { while (t < to - 1e-9) { const h = Math.min(1 / 240, to - t); life.update(h); reach.update(h, performance.now()); t += h; } };
    stage.controls.target.set(x, y, 0); stage.camera.position.set(x + Math.sin(a * s) * Math.cos(e * s) * d, y + Math.sin(e * s) * d, Math.cos(a * s) * Math.cos(e * s) * d); stage.controls.update();
    const start = shotEnd ? T - 0.9 + t0 : t0;
    for (let i = 0; i < n; i++) { adv(start + i * dt); stage.renderer.render(stage.scene, stage.camera); out.push(stage.renderer.domElement.toDataURL('image/png')); }
    return out;
  };
  window.curve = (n = 480) => { life.act = null; life.do('flap'); const o = []; for (let i = 0; i < n; i++) { life.update(1 / 480); const c = life.c; o.push([i / 480, c.liftL, c.spreadL, c.foldL, c.twistL, c.liftR, c.foldR]); } return o; };
});
for (const [move, name, t0, dt, n, cols] of SHEETS) {
  if (only && !only.includes(move)) continue;
  for (const [vn, v] of Object.entries(VIEWS)) {
    const dir = `${R}motion-${move}-${name}-${vn}/`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const frames = await p.evaluate(([m, t0, dt, n, v, end]) => run(m, t0, dt, n, v, end), [move, t0, dt, n, v, name === 'end']);
    frames.forEach((f, i) => fs.writeFileSync(`${dir}${String(i).padStart(3, '0')}.png`, Buffer.from(f.split(',')[1], 'base64')));
    const out = `${R}motion-${move}-${name}-${vn}.png`;
    execFileSync(FF, ['-y', '-loglevel', 'error', '-i', `${dir}%03d.png`, '-vf', `crop=iw*0.9:ih*0.9:iw*0.05:ih*0.05,scale=240:-1,tile=${cols}x${Math.ceil(n / cols)}`, '-frames:v', '1', out]); fs.rmSync(dir, { recursive: true }); console.log('sheet', out);
  }
}
if (!only || only.includes('flap')) {
  const rows = await p.evaluate(() => curve()), W = 900, H = 420, names = ['liftL', 'spreadL (x60)', 'foldL (x60)', 'twistL', 'liftR', 'foldR (x60)'], scale = [1, 60, 60, 1, 1, 60], col = ['#c33', '#36c', '#2a2', '#c80', '#933', '#6a6'];
  // the first beats of a burst: find where wings are open and print one cycle
  const i0 = rows.findIndex((r) => r[2] > 0.9), cyc = rows.slice(i0, i0 + 60);
  console.log('t(s)   liftL spreadL foldL twistL | liftR foldR'); cyc.filter((_, i) => i % 3 === 0).forEach((r) => console.log(r.map((x, i) => (i ? x.toFixed(2) : x.toFixed(3)).padStart(7)).join('')));
  const pg = await b.newPage({ viewport: { width: W, height: H } }); await pg.setContent(`<canvas id=c width=${W} height=${H}></canvas>`);
  await pg.evaluate(([rows, W, H, names, scale, col]) => { const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.font = '12px sans-serif'; const T = rows.at(-1)[0], X = (t) => 40 + (t / T) * (W - 60), Y = (v) => H - 30 - ((v + 20) / 100) * (H - 50); g.strokeStyle = '#ddd'; for (let v = -20; v <= 80; v += 20) { g.beginPath(); g.moveTo(40, Y(v)); g.lineTo(W - 20, Y(v)); g.stroke(); g.fillStyle = '#666'; g.fillText(v, 8, Y(v) + 4); }
    for (let k = 0; k < names.length; k++) { g.strokeStyle = col[k]; g.beginPath(); rows.forEach((r, i) => { const x = X(r[0]), y = Y(r[k + 1] * scale[k]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.fillStyle = col[k]; g.fillText(names[k], 50 + k * 140, 16); } }, [rows, W, H, names, scale, col]);
  await pg.locator('#c').screenshot({ path: `${R}motion-flap-curves.png` }); console.log('plot', `${R}motion-flap-curves.png`);
}
console.log(errs.length ? 'ERRORS ' + errs.slice(0, 3).join(' | ') : 'no page errors'); await b.close(); process.exit(errs.length ? 1 : 0);
