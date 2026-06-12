/* ================================================================
   Forms of Government PWA — Service Worker
   v2: added activate handler, cache cleanup, skipWaiting,
       clients.claim, and dynamic caching for same-origin GETs
================================================================ */

const CACHE_NAME = 'gov-app-v2';

const PRECACHE_ASSETS = [
  'index.html',
  'manifest.json',
  'service-worker.js'
];

/* ── INSTALL: pre-cache all static assets ─────────────────────── */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting()) // activate new SW immediately
  );
});

/* ── ACTIVATE: clean up old caches ───────────────────────────── */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(cacheNames =>
        Promise.all(
          cacheNames
            .filter(name => name !== CACHE_NAME) // delete anything not v2
            .map(name => {
              console.log('[SW] Deleting old cache:', name);
              return caches.delete(name);
            })
        )
      )
      .then(() => self.clients.claim()) // take control of all open tabs
  );
});

/* ── FETCH: cache-first, network fallback ────────────────────── */
self.addEventListener('fetch', event => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;

      // Not in cache — fetch from network
      return fetch(event.request).then(response => {
        // Only cache valid same-origin responses
        if (
          response.ok &&
          response.type !== 'opaque' &&
          event.request.url.startsWith(self.location.origin)
        ) {
          const toCache = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, toCache));
        }
        return response;
      }).catch(() => {
        // Network failed and no cache — return a simple offline message
        // for HTML navigations only
        if (event.request.headers.get('accept').includes('text/html')) {
          return new Response(
            '<h2 style="font-family:sans-serif;text-align:center;margin-top:3rem">You are offline. Please reconnect and reload.</h2>',
            { headers: { 'Content-Type': 'text/html' } }
          );
        }
      });
    })
  );
});
