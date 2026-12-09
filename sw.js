
const CACHE_PREFIX = 'alacant-star-crm-';
const CACHE_NAME = CACHE_PREFIX + 'v5';

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-192.png?v=2',
  './icon-512.png?v=2'
];

const ASSET_URLS = new Set(
  ASSETS.map(path =>
    new URL(path, self.registration.scope).href
  )
);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    await cache.addAll([
      './',
      './index.html',
      './manifest.json'
    ].map(path =>
      new Request(
        new URL(path, self.registration.scope),
        { cache: 'reload' }
      )
    ));

    await Promise.allSettled(
      ASSETS.slice(3).map(path =>
        cache.add(new Request(
          new URL(path, self.registration.scope),
          { cache: 'reload' }
        ))
      )
    );

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key =>
          key.startsWith(CACHE_PREFIX) &&
          key !== CACHE_NAME
        )
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;

  if (url.origin !== self.location.origin) return;

  if (!url.href.startsWith(
    self.registration.scope
  )) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);

      try {
        const response = await fetch(request, {
          cache: 'no-cache'
        });

        if (response.ok) {
          await cache.put(
            new URL(
              './index.html',
              self.registration.scope
            ).href,
            response.clone()
          );
        }

        return response;

      } catch (error) {
        return await cache.match(
          new URL(
            './index.html',
            self.registration.scope
          ).href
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
      await cache.put(request, response.clone());
    }

    return response;
  })());
});
