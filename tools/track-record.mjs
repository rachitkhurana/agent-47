// Records raw tracker output next to the true hand, for tuning depth offline. Writes renders/track.json
import { chromium } from 'playwright'; import { writeFileSync } from 'node:fs';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] }), p = await b.newPage({ viewport: { width: 900, height: 600 } });
await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { const { makeCam } = await import('/tools/fake-cam.js'); window.cam = await makeCam(640, 480); return cam.stream(); }; });
await p.goto((process.env.URL || 'http://127.0.0.1:4747/') + '?plain'); await p.waitForFunction(() => window.agent47); await p.click('[data-sense=camera]'); await p.waitForFunction(() => !document.querySelector('[data-sense=camera]').disabled && window.cam, null, { timeout: 60000 });
await p.waitForFunction(() => agent47.sight.handList?.length); const out = {};
for (const m of ['still', 'sway', 'fast', 'reach', 'poke', 'farpoke', 'curl', 'tilt', 'side']) out[m] = await p.evaluate(async (m) => {
  const { sight } = agent47, keep = sight.onHands, rows = []; cam.set(m); await new Promise((r) => setTimeout(r, 700)); sight.onHands = (l, a, at) => { rows.push({ at, now: performance.now(), h: l.map((d) => ({ pts: [...d.pts], world: [...d.world] })) }); keep(l, a, at); }; await new Promise((r) => setTimeout(r, 5500)); sight.onHands = keep;
  return { rows, truth: cam.log.map((q) => ({ now: q.now, p: q.pts.map((x) => x.toArray()).flat() })) }; }, m);
writeFileSync(new URL('../renders/track.json', import.meta.url), JSON.stringify(out)); console.log(Object.entries(out).map(([k, v]) => `${k} ${v.rows.length} seen ${v.rows.filter((r) => r.h.length).length}`).join(', ')); await b.close();
