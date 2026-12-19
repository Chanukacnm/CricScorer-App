// CricScorer service worker: keeps the app working with no internet.
// Bump CACHE (and the copy in components/OfflineStatus.tsx) to drop old caches.
const CACHE = 'cricscorer-v1';
const PRECACHE = ['/', '/manifest.webmanifest', '/icon-32.png', '/icon-96.png', '/icon-180.png', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const put = (req, res) => {
  if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Pages: try the network for the newest version, fall back to the saved copy.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => put('/', res)).catch(() => caches.match('/')));
    return;
  }

  // Hashed build files never change: serve from cache first.
  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => put(req, res))));
    return;
  }

  // Everything else: network first, cache as fallback.
  e.respondWith(fetch(req).then(res => put(req, res)).catch(() => caches.match(req)));
});
