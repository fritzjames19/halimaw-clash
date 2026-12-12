// Offline cache. Change VERSION whenever you upload a new game file so players get the update.
const VERSION = 'halimaw-v6', CORE = ['./', 'index.html', 'play.html', 'manifest.webmanifest', 'assets/site.css', 'assets/site.js', 'assets/game/fx.js', 'assets/game/data.js', 'assets/game/motion.js', 'assets/game/engine.js', 'assets/game/render.js', 'assets/game/online.js', 'assets/lib/peerjs.min.js', 'assets/game/game.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== VERSION).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin || r.url.endsWith('config.js') || r.headers.has('range')) return;
  e.respondWith(fetch(r).then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(r, copy)); return res; }).catch(() => caches.match(r).then((hit) => hit || caches.match('play.html'))));
});
