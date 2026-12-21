// Renders public/og.png (the link preview) from her model and the site's look. No photos. node tools/og-image.mjs
import { chromium } from 'playwright';
const url = process.env.URL || 'http://127.0.0.1:4747/', out = new URL('../public/og.png', import.meta.url).pathname, b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 }); p.on('pageerror', (e) => console.log(String(e)));
await p.goto(`${url}?plain`); await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 90000 });
await p.addStyleTag({ content: 'nav,#by,#hint,#status,#shareTop,#finder{display:none!important}#og{position:fixed;left:84px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;width:470px}#og h1{margin:0 0 18px;font-size:88px;line-height:1;font-weight:600;letter-spacing:-.035em}#og p{margin:0;font-size:28px;line-height:1.4;font-weight:400}#og small{margin-top:34px;font-size:20px;color:#40534f}' });
await p.evaluate(() => { const d = document.createElement('div'); d.id = 'og'; d.innerHTML = '<h1>Agent 47</h1><p>A budgie who lives in your browser. Show her your hand and she climbs on.</p><small>rachitkhurana.github.io/agent-47</small>'; document.body.append(d); const { stage, life } = agent47; stage.controls.enabled = false; life.setMood?.('calm'); stage.camera.setViewOffset(1200, 630, -200, 0, 1200, 630); });
await p.waitForTimeout(3500); await p.screenshot({ path: out }); console.log('wrote', out); await b.close();
