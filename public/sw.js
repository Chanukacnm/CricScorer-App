// CricScorer service worker: keeps the app working with no internet.
// Bump CACHE (and the copy in components/OfflineStatus.tsx) to drop old caches.
const CACHE = 'cricscorer-v2';
// Every page of the app. Pages read ids from the query string, so one copy per path is enough.
const ROUTES = ['/', '/match', '/matches', '/tournaments', '/teams', '/team', '/players', '/player'];
const PRECACHE = [...ROUTES, '/manifest.webmanifest', '/icon-32.png', '/icon-96.png', '/icon-180.png', '/icon-192.png', '/icon-512.png'];
// Build files (scripts, styles, fonts) named in a page's HTML.
const STATIC_REF = /\/_next\/static\/[^"'\s)\\<>]+/g;

// Saves every page, then every build file those pages need, so each page opens offline.
async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(PRECACHE);
  const refs = new Set();
  for (const route of ROUTES) {
    const res = await cache.match(route);
    for (const ref of (await res.text()).match(STATIC_REF) || []) refs.add(ref);
  }
  await cache.addAll([...refs]);
}

self.addEventListener('install', e => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Sign-out (and any later account change) posts 'logout': drop every cached response.
// A MessageChannel port, if given, is told 'cleared' when done.
self.addEventListener('message', e => {
  if (e.data !== 'logout') return;
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.map(k => caches.delete(k))))
      .then(() => { if (e.ports[0]) e.ports[0].postMessage('cleared'); }),
  );
});

const put = (key, res) => {
  if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  // Never touch writes, other sites, the API or anything sent with credentials (SR-15).
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return;
  if (req.headers.has('Authorization')) return;

  // Pages: try the network for the newest version, fall back to the saved copy of the
  // same page (any query string), then to Home.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => put(url.pathname, res))
        .catch(() => caches.match(url.pathname, { ignoreSearch: true }).then(hit => hit || caches.match('/'))),
    );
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
