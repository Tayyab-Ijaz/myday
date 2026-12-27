// My Day service worker: opens the app instantly and keeps it working offline.
// Your data is never cached here, only the app files. Your data is never cached here; it lives in the browser's storage and, if you sign in, your Supabase project (those calls go straight to the network).
// Bump V when you change this file's strategy; normal file edits are picked up automatically (network first).
const V = 'myday-v1';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'config.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const STATIC_3P = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())
));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())
));

const keep = (req, res) => {
  if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(V).then(c => c.put(req, copy)); }
  return res;
};

// Our own files: ask the network first so a new deploy shows up on the next open; fall back to the saved copy offline.
const networkFirst = req => fetch(req).then(res => keep(req, res)).catch(() =>
  caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())));

// Fonts and the Supabase library rarely change: serve the saved copy, refresh it quietly in the background.
const staleWhileRevalidate = req => caches.match(req).then(hit => {
  const net = fetch(req).then(res => keep(req, res)).catch(() => hit || Response.error());
  return hit || net;
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) return e.respondWith(networkFirst(req));
  // Fonts and the pinned Supabase library are cached. Anything else (such as the exchange-rate lookup) always goes to the network.
  if (STATIC_3P.includes(url.hostname) && (url.hostname !== 'cdn.jsdelivr.net' || url.pathname.includes('/@supabase/'))) return e.respondWith(staleWhileRevalidate(req));
});

// Background alerts: the server sends a small JSON message at the time of each reminder.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'My Day', {
    body: d.body || '', tag: d.key, icon: 'icon-192.png', badge: 'icon-192.png', data: { tab: d.tab || 'Today' }
  }));
});

// Tapping a notification opens (or focuses) the app on the right tab.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const tab = (e.notification.data && e.notification.data.tab) || 'Today';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs[0];
    if (c) { c.postMessage({ tab }); return c.focus(); }
    return clients.openWindow('./?tab=' + encodeURIComponent(tab));
  }));
});
