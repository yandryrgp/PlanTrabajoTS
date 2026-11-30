const CACHE_PREFIX = 'plantrabajo-';
const CACHE_NAME = 'plantrabajo-shell-v5';
const APP_SHELL = [
  '/',
  '/manifest.webmanifest',
  '/pwa-icon.svg',
  '/pwa-icon-192.png',
  '/pwa-badge-96.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept API traffic. This is the shared SQLite synchronization path.
  if (url.origin !== self.location.origin || url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    return;
  }

  // Keep navigations and application assets network-first. Use the shell only
  // as an offline fallback; never use cached content when the server is online.
  event.respondWith(
    fetch(request).catch(async () => {
      const cached = await caches.match(request);
      return cached || (request.mode === 'navigate' ? caches.match('/') : Response.error());
    })
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch { payload = { body: event.data?.text() || 'Tienes una nueva notificación.' }; }

  event.waitUntil((async () => {
    await self.registration.showNotification(payload.title || 'PlanTrabajo', {
      body: payload.body || 'Tienes una nueva notificación.',
      icon: payload.icon || '/pwa-icon-192.png',
      badge: payload.badge || '/pwa-badge-96.png',
      tag: payload.tag || undefined,
      renotify: true,
      silent: false,
      vibrate: [200, 100, 200],
      requireInteraction: Boolean(payload.requireInteraction),
      data: { url: payload.url || '/' },
      actions: [{ action: 'open', title: 'Abrir PlanTrabajo' }],
    });

    const openClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of openClients) {
      client.postMessage({ type: 'PLANT_PUSH_RECEIVED' });
    }
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.url || '/';
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client) await client.navigate(target);
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});
