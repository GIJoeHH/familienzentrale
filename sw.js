// Startet die App auch bei schlechtem Netz; Daten kommen immer live aus Supabase.
const C = 'fz-v14';
const SHELL = ['./', 'index.html', 'store.js?v=14', 'config.js?v=14', 'manifest.webmanifest', 'img/app-180.png', 'img/app-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Supabase & CDNs nicht anfassen
  if (u.pathname.includes('/img/')) { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(e.request, cp)); return res }))); return }
  e.respondWith(fetch(e.request).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(e.request, cp)); return res }).catch(() => caches.match(e.request)));
});
