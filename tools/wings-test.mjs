// Renders the wings in held poses from four sides, diffs the folded wing against the plain sheet, and compares fps. Pictures go to renders. node tools/wings-test.mjs
// URL=http://127.0.0.1:4754/ POSES=s1 VIEWS=back node tools/wings-test.mjs   (POSES, VIEWS: optional filters)
import { chromium } from 'playwright';
const url = process.env.URL || 'http://127.0.0.1:4747/', R = new URL('../renders/', import.meta.url).pathname, b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] }); let failed = 0;
const POSES = { s0: {}, s09: { spread: 0.09 }, s012: { spread: 0.12 }, s02: { spread: 0.2 }, s03: { spread: 0.3 }, s05: { spread: 0.5 }, s1: { spread: 1 }, s1fold: { spread: 1, fold: 0.6 }, s1twist: { spread: 1, twist: 25 }, flapup: { spread: 0.95, lift: 74 }, flapdown: { spread: 0.95, lift: -6 } };
const VIEWS = { front: [0, 8, 0.75, 0.04], back: [180, 14, 0.75, 0.04], side: [80, 6, 0.75, 0.04], below: [-25, -45, 0.6, 0.03], zfront: [25, 10, 0.3, 0.03, 0.045], zback: [160, 14, 0.3, 0.03, 0.045], zbelow: [60, -40, 0.3, 0.025, 0.045], top: [0, 78, 0.55, 0.03], under: [0, -78, 0.55, 0.03], ztop: [20, 70, 0.32, 0.03, 0.05], zunder: [20, -70, 0.32, 0.03, 0.05] }, only = (k) => (process.env[k] ? process.env[k].split(',') : null);
const open = async (flags = '') => { for (let i = 0; ; i++) try { return await open1(flags); } catch (e) { if (i > 2) throw e; await new Promise((r) => setTimeout(r, 1500)); } };   // vite may reload the page once after an edit
const open1 = async (flags = '') => {
  const p = await b.newPage({ viewport: { width: 1000, height: 760 } }), errs = []; await p.addInitScript(() => { let a = 7; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });   // same perch every time
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(`${url}?plain${flags}`); await p.addStyleTag({ content: 'body *{visibility:hidden}canvas{visibility:visible}' }); await p.waitForFunction(() => window.agent47, null, { timeout: 60000 });
  const { CHANNELS } = await p.evaluate(async () => ({ CHANNELS: (await import('/src/rig.js')).CHANNELS }));
  await p.evaluate((CH) => {   // reach.update is stubbed: her feet shuffle on their own
    const r = agent47.life.rig, o = r.apply; window.zero = Object.fromEntries(CH.map((k) => [k, 0])); window.hold = { ...zero }; window.cost = [0, 0]; agent47.reach.update = () => {}; r.apply = function (c) { Object.assign(c, window.hold); const t = performance.now(); o.call(r, c); cost[0] += performance.now() - t; cost[1]++; }; }, CHANNELS);
  return { p, errs, pose: async (h, view = 'front') => { await p.evaluate(([h, view]) => { window.hold = { ...zero, ...h }; const { stage } = agent47, v = view; if (Array.isArray(v)) { const [a, e, d, y, x = 0] = v, s = Math.PI / 180; stage.controls.target.set(x, y, 0); stage.camera.position.set(x + Math.sin(a * s) * Math.cos(e * s) * d, y + Math.sin(e * s) * d, Math.cos(a * s) * Math.cos(e * s) * d); stage.controls.update(); } else agent47.look(v); }, [h, view]); await p.waitForTimeout(450); } };
};
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, more); };

// pictures
{
  const { p, errs, pose } = await open();
  for (const [pn, h] of Object.entries(POSES)) { if (only('POSES') && !only('POSES').includes(pn)) continue; for (const [vn, v] of Object.entries(VIEWS)) { if (only('VIEWS') && !only('VIEWS').includes(vn)) continue; await pose(h, v); await p.evaluate((hide) => agent47.stage.scene.traverse((o) => { if (o.geometry?.type === 'CylinderGeometry') o.visible = !hide; }), /under/.test(vn)); await p.screenshot({ path: `${R}wings-${pn}-${vn}.png` }); } }
  check('no page errors', !errs.length, errs.slice(0, 3).join(' | ')); await p.close();
}

// folded wing, plain sheet against the sheet with feathers installed
if (!process.env.PICTURES_ONLY) {
  const off = await open('&nofeathers'), on = await open(process.env.SELF ? '&nofeathers' : ''), shots = [];
  for (const w of [off, on]) await w.p.evaluate(() => { agent47.stage.scene.traverse((o) => { if (o.geometry?.type === 'CylinderGeometry') o.visible = false; }); });   // the perch is random wood grain
  for (const v of ['body', 'back', 'left']) { const pair = []; for (const w of [off, on]) { await w.pose({}, v); pair.push((await w.p.screenshot()).toString('base64')); } shots.push([v, ...pair]); (await import('fs')).writeFileSync(`${R}folded-${v}-off.png`, Buffer.from(pair[0], 'base64')); (await import('fs')).writeFileSync(`${R}folded-${v}-on.png`, Buffer.from(pair[1], 'base64')); }
  const diff = await off.p.evaluate(async (shots) => {
    const load = (b) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + b; }), out = {};
    for (const [v, a, b] of shots) { const A = await load(a), B = await load(b), c = document.createElement('canvas'); c.width = A.width; c.height = A.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(A, 0, 0); const da = g.getImageData(0, 0, c.width, c.height).data; g.drawImage(B, 0, 0); const db = g.getImageData(0, 0, c.width, c.height).data; let n = 0, max = 0, x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; for (let i = 0; i < da.length; i += 4) { const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2])); if (d > 2) { n++; const x = (i / 4) % c.width, y = Math.floor(i / 4 / c.width); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (d > max) max = d; } out[v] = { differing: n, of: da.length / 4, max, box: [x0, y0, x1, y1] }; }
    return out;
  }, shots);
  for (const [v, d] of Object.entries(diff)) check(`folded ${v}: pixels differing by more than 2/255`, d.differing === 0, `${d.differing} of ${d.of}, max channel diff ${d.max}, box ${d.box}`);
  const fps = async (w) => { await w.pose({ spread: 1 }, 'front'); await w.p.evaluate(() => { cost[0] = cost[1] = 0; }); const live = await w.p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 4000 ? requestAnimationFrame(f) : res({ fps: +(n / 4).toFixed(1), applyMs: +(cost[0] / cost[1]).toFixed(3) }); }; requestAnimationFrame(f); }));
    // vsync caps the live number, so also time back-to-back renders with the GPU drained each time
    const gpu = await w.p.evaluate(() => { const { stage } = agent47, gl = stage.renderer.getContext(), r = () => { agent47.life.update(0.016); stage.renderer.render(stage.scene, stage.camera); gl.finish(); }; for (let i = 0; i < 20; i++) r(); const t0 = performance.now(); for (let i = 0; i < 150; i++) r(); return +((performance.now() - t0) / 150).toFixed(2); });
    return { ...live, frameMs: gpu }; };
  const a = await fps(off), c = await fps(on); console.log('fps feathers off', JSON.stringify(a), '| on', JSON.stringify(c));
  check('no page errors (feathers on)', !on.errs.length, on.errs.slice(0, 3).join(' | ')); await off.p.close(); await on.p.close();
}

// a live flap, caught mid-stroke (set LIVE=0 to skip)
if (process.env.LIVE !== '0' && !process.env.PICTURES_ONLY) {
  const { p, errs } = await open(), saved = {}; await p.evaluate(() => { const r = agent47.life.rig, o = r.apply; r.apply = function (c) { window.last = { ...c }; o.call(r, c); }; window.hold = {}; });   // hold is empty now: life drives
  await p.evaluate(() => { agent47.life.auto = false; agent47.life.do('flap'); });
  for (const [vn, v] of [['front', VIEWS.front], ['back', VIEWS.back]]) for (const t of [0.5, 0.85]) { await p.evaluate(([v]) => { const { stage } = agent47, [a, e, d, y] = v, s = Math.PI / 180; stage.controls.target.set(0, y, 0); stage.camera.position.set(Math.sin(a * s) * Math.cos(e * s) * d, y + Math.sin(e * s) * d, Math.cos(a * s) * Math.cos(e * s) * d); stage.controls.update(); agent47.life.do('flap'); }, [v]); await p.waitForTimeout(t * 1000); await p.screenshot({ path: `${R}wings-live-flap-${vn}-${t}.png` }); }
  check('live flap: no page errors', !errs.length, errs.slice(0, 3).join(' | ')); await p.close();
}

await b.close(); console.log(failed ? `${failed} failed` : 'all pass'); process.exit(failed ? 1 : 0);
