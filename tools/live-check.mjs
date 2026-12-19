// Opens a hosted copy, turns on a simulated camera, and proves that tracking works and that nothing can be sent to another server.
// node tools/live-check.mjs https://your-site/agent-47/
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const url = process.argv[2] || 'http://127.0.0.1:4749/agent-47/', home = new URL(url).origin, b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), out = new Set(), errs = new Set(), bad = new Set();
p.on('request', (r) => { if (!r.url().startsWith(home) && !/^(blob|data):/.test(r.url())) out.add(r.url().slice(0, 90)); }); p.on('response', (r) => r.status() >= 400 && bad.add(`${r.status()} ${r.url()}`)); p.on('pageerror', (e) => errs.add(String(e))); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.add(m.text().slice(0, 240)));
await p.addInitScript(() => { const c = Object.assign(document.createElement('canvas'), { width: 640, height: 480 }), g = c.getContext('2d'), i = new Image(); window.still = i; setInterval(() => { g.fillStyle = '#888'; g.fillRect(0, 0, 640, 480); if (i.complete && i.width) g.drawImage(i, Math.sin(performance.now() / 600) * 30, 0, 640, 480); }, 33); navigator.mediaDevices.getUserMedia = async () => c.captureStream(30); });
const t = Date.now(); await p.goto(url); await p.waitForSelector('body.ready', { timeout: 120000 }); console.log('ready after', Date.now() - t, 'ms'); await p.evaluate(() => { still.src = 'hand/warm-up.jpg'; });
await p.click('[data-sense=camera]'); const seen = await p.waitForFunction(() => Object.values(agent47.reach.hands).some((h) => h.on), null, { timeout: 60000 }).then(() => true, () => false); console.log('hand tracked', seen, '| status:', await p.textContent('#status'));
const tries = []; for (const w of p.workers()) tries.push(await w.evaluate(async () => { const f = Object.getPrototypeOf(Object.getPrototypeOf(self)).fetch || WorkerGlobalScope.prototype.fetch; try { await f.call(self, 'https://example.com/', { mode: 'no-cors' }); return 'WENT OUT'; } catch (e) { return 'blocked'; } }));
tries.push(await p.evaluate(() => fetch('https://example.com/', { mode: 'no-cors' }).then(() => 'WENT OUT', () => 'blocked'))); console.log('sending out from workers and page:', tries.join(', '));
await p.waitForTimeout(1500); console.log('outside requests', [...out], '| failed files', [...bad], '| console', [...errs]); await b.close(); if (!seen || tries.includes('WENT OUT') || bad.size) process.exit(1);
