// Visits are counted with Google Analytics when GA_ID is set, which only the Publish workflow does. It is told nothing about the camera, mic or what you do with her. No ads, and no cookies in Europe, where they need a yes first.
const GA = process.env.GA_ID, ga = 'https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com';
const europe = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' '), no = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
const tag = (html) => html.replace(/connect-src 'self' blob:/, `$& ${ga}`).replace(/script-src 'self'/, '$& https://*.googletagmanager.com').replace(/img-src 'self'/, `$& ${ga}`)
  .replace('<style>', `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA}"></script><script>window.dataLayer=[];function gtag(){dataLayer.push(arguments)}gtag('consent','default',${JSON.stringify({ ...no, analytics_storage: 'granted' })});gtag('consent','default',${JSON.stringify({ ...no, analytics_storage: 'denied', region: europe })});gtag('js',new Date());gtag('config','${GA}',{allow_google_signals:false,allow_ad_personalization_signals:false})</script>\n<style>`);
// Apart from that, nothing on the page, workers included, may talk to another server. MediaPipe ships with a usage logger; this blocks it.
const live = "connect-src 'self' blob:", dev = `${live} ws://127.0.0.1:* ws://localhost:*`;
export default ({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? process.env.BASE || '/agent-47/' : '/',
  server: { proxy: { '/brain': 'http://127.0.0.1:4750' } },
  worker: { format: 'es' },
  build: { target: 'esnext', chunkSizeWarningLimit: 2000 },
  plugins: [{ name: 'lock', transformIndexHtml: { order: 'pre', handler: (html) => { const locked = html.replace(/connect-src [^;]+/, command === 'build' ? live : dev); return command === 'build' && GA ? tag(locked) : locked; } } }],
});
