/**
 * PLAM service worker.
 *
 * - Precaches the offline fallback and brand assets.
 * - Uses network-first navigation with an offline fallback.
 * - Uses cache-first for immutable Next.js chunks and static assets.
 * - Never caches API responses, Firestore data or dynamic HTML.
 * - Optionally initializes Firebase Messaging (when the registration URL
 *   includes the public Firebase config) to receive push notifications.
 */

const params = new URL(self.location.href).searchParams;
let firebaseConfig = null;
try {
  const rawConfig = params.get('config');
  if (rawConfig) firebaseConfig = JSON.parse(rawConfig);
} catch {
  firebaseConfig = null;
}

if (firebaseConfig) {
  importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js');
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const data = payload.data || {};
    let actions = [];
    try {
      actions = JSON.parse(data.actions || '[]');
    } catch {
      actions = [];
    }
    return self.registration.showNotification(data.title || 'PLAM', {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      data: { url: data.url || '/plam-admin', acts: data.acts || '{}' },
      actions,
    });
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const notificationData = event.notification.data || {};
  let acts = {};
  try {
    acts = JSON.parse(notificationData.acts || '{}');
  } catch {
    acts = {};
  }
  let targetUrl = notificationData.url || '/plam-admin';
  if (event.action && event.action in acts) {
    targetUrl = acts[event.action];
  } else if (event.action && !notificationData.url) {
    return;
  }

  event.waitUntil(
    (async () => {
      const clientList = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clientList) {
        if ('focus' in client) {
          await client.focus();
          if ('navigate' in client) {
            try {
              await client.navigate(targetUrl);
            } catch {
              client.postMessage({ type: 'plam-navigate', url: targetUrl });
            }
          }
          return;
        }
      }
      await clients.openWindow(targetUrl);
    })()
  );
});

const CACHE_NAME = 'plam-static-v1';
const PRECACHE_URLS = [
  '/offline.html',
  '/logo300.webp',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((cacheName) => cacheName !== CACHE_NAME)
            .map((cacheName) => caches.delete(cacheName))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);

  if (requestUrl.origin !== self.location.origin) return;
  if (requestUrl.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline.html')));
    return;
  }

  const isStaticAsset =
    requestUrl.pathname.startsWith('/_next/static/') ||
    requestUrl.pathname.startsWith('/icons/') ||
    /\.(?:png|jpe?g|webp|svg|ico|woff2?)$/i.test(requestUrl.pathname);

  if (!isStaticAsset) return;

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;

      return fetch(request).then((networkResponse) => {
        if (networkResponse.ok) {
          const responseCopy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseCopy));
        }

        return networkResponse;
      });
    })
  );
});
