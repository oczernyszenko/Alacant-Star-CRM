
const CACHE_PREFIX = 'alacant-star-crm-';
const CACHE_NAME = CACHE_PREFIX + 'v10';

const CORE = [
  './',
  './index.html',
  './manifest.json'
];

const ICONS = [
  './icon-192.png',
  './icon-512.png',
  './icon-192.png?v=2',
  './icon-512.png?v=2'
];

const absolute = path =>
  new URL(path, self.registration.scope).href;

const ASSET_URLS = new Set(
  [...CORE, ...ICONS].map(absolute)
);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    await cache.addAll(
      CORE.map(path =>
        new Request(absolute(path), {
          cache: 'reload'
        })
      )
    );

    await Promise.allSettled(
      ICONS.map(path =>
        cache.add(new Request(absolute(path), {
          cache: 'reload'
        }))
      )
    );

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys.filter(key =>
        key.startsWith(CACHE_PREFIX) &&
        key !== CACHE_NAME
      ).map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;
  if (!url.href.startsWith(self.registration.scope)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);

      try {
        const response = await fetch(request, {
          cache: 'no-cache'
        });

        if (response.ok &&
            [absolute('./'), absolute('./index.html')]
              .includes(url.href)) {
          try {
            await cache.put(
              absolute('./index.html'),
              response.clone()
            );
          } catch (error) {
            console.warn('Cache:', error);
          }
        }

        return response;

      } catch (error) {
        return await cache.match(
          absolute('./index.html')
        ) || Response.error();
      }
    })());

    return;
  }

  if (!ASSET_URLS.has(url.href)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    if (cached) return cached;

    const response = await fetch(request);

    if (response.ok) {
      try {
        await cache.put(request, response.clone());
      } catch (error) {
        console.warn('Cache:', error);
      }
    }

    return response;
  })());
});
