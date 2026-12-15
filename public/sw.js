// Service worker for the installable web app (PWA).
// Pages and API calls always go to the network, so riders never see stale orders.
// Only the app's own built files (/_expo/, /assets/, /icons/, fonts) are cached, so
// it opens fast after the first visit. A new deploy has new file names, so it
// replaces the old cache on its own.
const CACHE = 'kool-logistics-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const isStatic = /^\/(_expo|assets|icons)\//.test(url.pathname) || /\.(woff2?|ttf|png|jpg|svg|ico)$/.test(url.pathname);
  if (!isStatic) return; // pages: straight to the network

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    }),
  );
});
