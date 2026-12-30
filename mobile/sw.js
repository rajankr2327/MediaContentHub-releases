// Offline copy of the app. Raise the version whenever a file changes.
const CACHE = 'mch-mobile-v4';
const FILES = ['./', 'index.html', 'app.js', 'pdf-lib.min.js', 'pdf.min.mjs', 'pdf.worker.min.mjs', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) =>
  Promise.all(keys.filter((k) => k.startsWith('mch-mobile-') && k !== CACHE).map((k) => caches.delete(k))))));
self.addEventListener('fetch', (e) => e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request))));
