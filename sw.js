const CACHE = 'fino-v3181';
const ASSETS = [
  './',
  './index.html',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Web Share Target: POST with file -> store in Cache, redirect GET so app can read
  if (req.method === 'POST' && (url.pathname.endsWith('/index.html') || url.pathname.endsWith('/'))) {
    event.respondWith((async () => {
      try {
        const formData = await req.formData();
        const file = formData.get('file');
        if (file && file.size) {
          const cache = await caches.open(CACHE + '-share');
          await cache.put('shared-file', new Response(file, {
            headers: { 'Content-Type': file.type || 'application/json', 'X-File-Name': file.name || 'backup.json' }
          }));
        }
      } catch (e) {}
      return Response.redirect(url.pathname + '?shared=1', 303);
    })());
    return;
  }

  if (req.method !== 'GET') return;

  // Network-first for app shell so updates apply on installed PWA
  if (url.pathname.endsWith('.html') || url.pathname.endsWith('.js') || url.pathname.endsWith('/')) {
    event.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    }))
  );
});
