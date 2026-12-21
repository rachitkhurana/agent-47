import { chromium } from 'playwright';
import fs from 'node:fs';
const url = process.env.URL || 'http://127.0.0.1:4754/', out = process.env.OUT, P = JSON.parse(process.env.POSE || '{"spread":1,"lift":0}');
const V = JSON.parse(process.env.CAMS || '{"own":[[-0.3,0.2,-0.32],[0,0.03,0]],"top":[[0,0.5,0],[0,0.03,0]]}');
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] }), p = await b.newPage({ viewport: { width: 700, height: 700 } });
await p.goto(`${url}?plain`); await p.addStyleTag({ content: 'body *{visibility:hidden}canvas{visibility:visible}' }); await p.waitForFunction(() => window.agent47, null, { timeout: 60000 });
await p.evaluate(() => { const { stage, life } = agent47; stage.renderer.setAnimationLoop(null); life.auto = false; window.shot = (h, o, t) => { if (t === 'sh') { const q = new (life.rig.bones.upper_armL.o.position.constructor)(); const ps = ['upper_armL', 'upper_armR'].map((k) => life.rig.bones[k].o.getWorldPosition(q.clone())); t = (ps[0].x < ps[1].x ? ps[0] : ps[1]).toArray(); } const c = Object.fromEntries(Object.keys(life.c).map((k) => [k, 0])); Object.assign(c, h); life.rig.apply(c); const { camera, controls } = stage; controls.target.set(...t); camera.up.set(0, 1, 0); camera.position.set(t[0] + o[0], t[1] + o[1], t[2] + o[2]); if (Math.abs(o[0]) + Math.abs(o[2]) < 0.05) camera.up.set(0, 0, -1); camera.lookAt(controls.target); stage.renderer.render(stage.scene, camera); return stage.renderer.domElement.toDataURL('image/png'); }; });
for (const [n, [o, t]] of Object.entries(V)) fs.writeFileSync(`${out}-${n}.png`, Buffer.from((await p.evaluate(([h, o, t]) => shot(h, o, t), [P, o, t])).split(',')[1], 'base64'));
await b.close();
