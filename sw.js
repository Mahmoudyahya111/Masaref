/* Masareef — offline shell */
const BUILD = 'v102';
const CACHE = 'masareef-' + BUILD;
const FILES = [
  './', 'index.html', 'css/app.css',
  'js/i18n.js', 'js/db.js', 'js/parse.js', 'js/insights.js',
  'js/importer.js', 'js/statement.js', 'js/planner.js', 'js/ui.js', 'js/pages.js', 'js/main.js', 'js/report.js', 'js/sync.js',
  'js/sync.js', 'js/firebase-config.js',
  'version.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'
];

self.addEventListener('install', e => {
  // cache: 'reload' so a file the browser already holds (GitHub Pages sends max-age=600) cannot be
  // precached into the new cache - that is how a new build ends up serving last build's scripts
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()).catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const hadOld = keys.some(k => k !== CACHE);          // an update, not the first install
    await self.clients.claim();
    if (hadOld) {
      // GitHub Pages serves HTML with max-age=600, so reload through a build-stamped URL to bypass it
      const cs = await self.clients.matchAll({ type: 'window' });
      for (const c of cs) {
        try {
          const u = new URL(c.url);
          if (u.searchParams.get('v') !== BUILD) {
            u.searchParams.set('v', BUILD);
            u.searchParams.set('t', String(Date.now()));  // a URL the HTTP cache cannot answer with the old page
            await c.navigate(u.href);                     // once: the new page already carries ?v=BUILD
          }
        } catch (err) {}
      }
    }
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
  })());
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // let CDN (pdf.js, OCR) go to the network
  // a page load always asks the network first: a cache that outlives its build must never pin an old app
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put('index.html', copy)).catch(() => {});
        return res;
      }).catch(() => caches.open(CACHE).then(c => c.match('index.html')))
    );
    return;
  }
  // only this build's cache counts, so an old cache can never serve stale files
  e.respondWith(
    caches.open(CACHE).then(c => c.match(req)).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.open(CACHE).then(c => c.match('index.html'))))
  );
});
