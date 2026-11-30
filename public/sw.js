const CACHE_NAME = 'fluentra-shell-v2';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

async function isValidFluentraShellResponse(response) {
  if (!response || !response.ok) return false;
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) return false;
  try {
    const html = await response.clone().text();
    const looksLikeRenderInterstitial =
      html.includes('APPLICATION LOADING') ||
      html.includes('SERVICE WAKING UP') ||
      html.includes('WELCOME TO RENDER');
    return !looksLikeRenderInterstitial && html.includes('id="root"');
  } catch {
    return false;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
      .catch((err) => {
        console.warn('PWA service worker precache error:', err);
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // NEVER cache API requests, Vite dev modules, WebSocket endpoints, or Firestore/Auth transactions
  if (
    event.request.method !== 'GET' ||
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // Handle navigation requests (SPA HTML entry): protect returning visitors from Render wake-up interstitials
  if (event.request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cachedShell = await caches.match('/index.html').then((hit) => hit || caches.match('/'));

        const networkFetch = fetch(event.request)
          .then(async (networkResponse) => {
            if (await isValidFluentraShellResponse(networkResponse)) {
              const copy = networkResponse.clone();
              const cache = await caches.open(CACHE_NAME);
              await cache.put('/index.html', copy);
              return networkResponse;
            }
            return null;
          })
          .catch(() => null);

        if (cachedShell) {
          // Give warm servers up to 350ms to return fresh HTML; otherwise boot cached Fluentra shell immediately
          const quickNetwork = await Promise.race([
            networkFetch,
            new Promise((resolve) => setTimeout(() => resolve(null), 350)),
          ]);
          if (quickNetwork) {
            return quickNetwork;
          }
          // Wake backend quietly in background
          event.waitUntil(
            Promise.allSettled([networkFetch, fetch('/api/health', { cache: 'no-store' })])
          );
          return cachedShell;
        }

        const fresh = await networkFetch;
        if (fresh) return fresh;
        return fetch(event.request);
      })()
    );
    return;
  }

  // Stale-while-revalidate for static assets
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === 'basic'
          ) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});
