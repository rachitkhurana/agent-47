// Nothing on the page, workers included, may talk to another server. MediaPipe ships with a usage logger; this blocks it.
const live = "connect-src 'self' blob:", dev = `${live} ws://127.0.0.1:* ws://localhost:*`;
export default ({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? process.env.BASE || '/agent-47/' : '/',
  server: { proxy: { '/brain': 'http://127.0.0.1:4750' } },
  worker: { format: 'es' },
  build: { target: 'esnext', chunkSizeWarningLimit: 2000 },
  plugins: [{ name: 'lock', transformIndexHtml: { order: 'pre', handler: (html) => html.replace(/connect-src [^;]+/, command === 'build' ? live : dev) } }],
});
