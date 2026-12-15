/* © 2026 FR · MyBudget — All Rights Reserved */
const CACHE_NAME = 'mybudget-offline-v11';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png'
];

// iOS Safari rejects cached navigation responses with redirected === true
async function cleanResponse(response) {
  if (!response || !response.redirected) return response;
  const body = await response.blob();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const url of ASSETS) {
        try {
          const req = new Request(url, { cache: 'reload' });
          const res = await fetch(req);
          if (res && res.ok) {
            await cache.put(url, await cleanResponse(res));
          }
        } catch (err) {
          // Ignore individual fetch errors during install
        }
      }
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html', { ignoreSearch: true }).then((cached) => {
        if (cached) {
          if (self.navigator.onLine) {
            fetch(req).then(async (netRes) => {
              if (netRes && netRes.ok) {
                const cleaned = await cleanResponse(netRes.clone());
                const cache = await caches.open(CACHE_NAME);
                await cache.put('./index.html', cleaned);
              }
            }).catch(() => {});
          }
          return cleanResponse(cached);
        }
        return fetch(req).then(async (netRes) => {
          if (netRes && netRes.ok) {
            const cleaned = await cleanResponse(netRes.clone());
            const cache = await caches.open(CACHE_NAME);
            await cache.put('./index.html', cleaned);
          }
          return netRes;
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then(async (netRes) => {
        if (netRes && netRes.ok) {
          const cleaned = await cleanResponse(netRes.clone());
          const cache = await caches.open(CACHE_NAME);
          await cache.put(req, cleaned);
        }
        return netRes;
      });
    })
  );
});
