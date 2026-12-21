// Held wing poses from the top, front, side and back, tiled per pose set. Pictures go to renders. node tools/pose-test.mjs
// URL=http://127.0.0.1:4754/ POSES='{"a":{"spread":1,"lift":0}}' node tools/pose-test.mjs
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const url = process.env.URL || 'http://127.0.0.1:4747/', R = new URL('../renders/', import.meta.url).pathname;
const POSES = process.env.POSES ? JSON.parse(process.env.POSES) : { 'lift-60': { spread: 1, lift: -60 }, lift0: { spread: 1, lift: 0 }, 'lift+60': { spread: 1, lift: 60 }, 'lift+100': { spread: 1, lift: 100 } };
const VIEWS = process.env.VIEWS ? JSON.parse(process.env.VIEWS) : { top: [0, 89, 0.55, 0.03], front: [0, 6, 0.6, 0.04], side: [90, 6, 0.6, 0.04], back: [180, 12, 0.6, 0.04] };
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] }), p = await b.newPage({ viewport: { width: 600, height: 600 } });
if (process.env.INIT) await p.addInitScript(process.env.INIT);
await p.goto(`${url}?plain`); await p.addStyleTag({ content: 'body *{visibility:hidden}canvas{visibility:visible}' }); await p.waitForFunction(() => window.agent47, null, { timeout: 60000 });
await p.evaluate(() => { const { stage, life } = agent47; stage.renderer.setAnimationLoop(null); life.auto = false; window.shot = (h, v) => { const c = Object.fromEntries(Object.keys(life.c).map((k) => [k, 0])); Object.assign(c, h); life.rig.apply(c); const { camera, controls } = stage, [a, e, d, y] = v, s = Math.PI / 180; controls.target.set(0, y, 0); camera.up.set(0, 1, 0); camera.position.set(Math.sin(a * s) * Math.cos(e * s) * d, y + Math.sin(e * s) * d, Math.cos(a * s) * Math.cos(e * s) * d); if (e > 80) camera.up.set(0, 0, -1); camera.lookAt(controls.target); stage.renderer.render(stage.scene, camera); return stage.renderer.domElement.toDataURL('image/png'); }; });
const tmp = `${R}pose-tmp/`; fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true }); const names = Object.keys(POSES);
for (const [i, n] of names.entries()) for (const [j, v] of Object.keys(VIEWS).entries()) fs.writeFileSync(`${tmp}${String(i * Object.keys(VIEWS).length + j).padStart(3, '0')}.png`, Buffer.from((await p.evaluate(([h, v]) => shot(h, v), [POSES[n], VIEWS[v]])).split(',')[1], 'base64'));
const out = `${R}pose-${process.env.TAG || 'sheet'}.png`; execFileSync('/opt/homebrew/bin/ffmpeg', ['-y', '-loglevel', 'error', '-i', `${tmp}%03d.png`, '-vf', `scale=300:-1,tile=${Object.keys(VIEWS).length}x${names.length}`, '-frames:v', '1', out]); fs.rmSync(tmp, { recursive: true }); console.log(out, 'rows:', names.join(' | '), 'cols: top front side back'); await b.close();
