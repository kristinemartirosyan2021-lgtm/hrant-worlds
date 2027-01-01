// Պահում է միայն հավելվածի ֆայլերը։ Պատվերները (Supabase) երբեք չեն պահվում այստեղ։
const CACHE = 'aiqez-v2';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/icons/logo.png'])));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function fetchAndStore(request, key) {
  const res = await fetch(request);
  if (res.ok) (await caches.open(CACHE)).put(key, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;

  if (request.mode === 'navigate') {
    if (url.pathname !== '/') return; // հաճախորդի ձևը՝ միշտ ցանցից
    // Նախ ցանց՝ որ նոր տարբերակը միանգամից երևա
    e.respondWith(fetchAndStore(request, '/').catch(() => caches.match('/')));
  } else if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    e.respondWith(caches.match(request).then((hit) => hit || fetchAndStore(request, request)));
  }
});

self.addEventListener('push', (e) => {
  const { title, body, tag } = e.data.json();
  e.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge.png',
      vibrate: [200, 100, 200],
    }),
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((all) => {
      const open = all.find((c) => new URL(c.url).pathname === '/');
      return open ? open.focus() : self.clients.openWindow('/');
    }),
  );
});
