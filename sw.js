/* Masareef — offline shell */
const CACHE = 'masareef-v23';
const FILES = [
  './', 'index.html', 'css/app.css',
  'js/i18n.js', 'js/db.js', 'js/parse.js', 'js/insights.js',
  'js/importer.js', 'js/statement.js', 'js/ui.js', 'js/pages.js', 'js/main.js',
  'js/sync.js', 'js/firebase-config.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()).catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // let CDN (pdf.js, OCR) go to the network
  // only this build's cache counts, so an old cache can never serve stale files
  e.respondWith(
    caches.open(CACHE).then(c => c.match(req)).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.open(CACHE).then(c => c.match('index.html'))))
  );
});
