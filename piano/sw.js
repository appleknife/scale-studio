// sw.js — Piano Studio offline.
//
// Newest first, the kept copy when there is no connection: nothing needs a
// version stamp when a change is published. The piano recordings never change,
// so those are the other way round.
//
// The name must begin with "piano-studio": Scale Studio's worker shares this
// site's cache storage and leaves only that prefix alone.
const CACHE = 'piano-studio-2';
const SHELL = [
  'index.html', 'app.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  ...['app', 'audio', 'engrave', 'glyphs', 'i18n', 'keyboard', 'piece', 'plan', 'scales', 'sight', 'theory'].map((n) => `src/${n}.js`),
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((p) => new Request(p, { cache: 'reload' })))));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('piano-studio') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  const key = request.mode === 'navigate' && url.pathname.endsWith('/') ? 'index.html' : request;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const kept = await cache.match(key);
      if (kept && url.pathname.includes('/samples/')) return kept;
      try {
        // Past the browser's own ten-minute copy, so files are never a mix of
        // two versions.
        const response = await fetch(request.url, { cache: 'no-cache' });
        if (response.status === 200) cache.put(key, response.clone()).catch(() => {});
        return response;
      } catch (err) {
        if (kept) return kept;
        throw err;
      }
    }),
  );
});
