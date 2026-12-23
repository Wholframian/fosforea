// Permite jugar sin conexión. Red primero, para recibir siempre la última versión.
const CACHE = 'fosforea-6';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'fonts/grandstander.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'vendor/peerjs.min.js', ...['main', 'sim', 'ai', 'levels', 'render', 'audio', 'input', 'net', 'perks'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('fosforea-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./'))));
});
