// CricScorer service worker: keeps the app working with no internet.
// Registered as /sw.js?v=<build id>, so every deploy installs a new worker with its own cache.
// Pages are saved only during install, all from one build, so offline use never mixes versions.
const BUILD = new URL(self.location.href).searchParams.get('v');
if (!BUILD) throw new Error('sw.js must be registered with ?v=<build id>');
const CACHE = `cricscorer-${BUILD}`;
// Every page of the app. Pages read ids from the query string, so one copy per path is enough.
const ROUTES = ['/', '/match', '/matches', '/tournaments', '/tournament', '/teams', '/team', '/players', '/player'];
const PRECACHE = [...ROUTES, '/manifest.webmanifest', '/icon-32.png', '/icon-96.png', '/icon-180.png', '/icon-192.png', '/icon-512.png'];
// Build files (scripts, styles, fonts) named in a page's HTML.
const STATIC_REF = /\/_next\/static\/[^"'\s)\\<>]+/g;

// Saves every page, then every build file those pages need, so each page opens offline.
// 'reload' skips the browser's own HTTP cache, which may hold a page of an older build.
// DONE is stored last. When it is there, this build is already saved: the browser installs
// this address again when the file sw.js itself changes, and the site then has newer pages
// that must not get into this build's cache.
const DONE = '/__offline-copy-complete';
async function precache() {
  const cache = await caches.open(CACHE);
  if (await cache.match(DONE)) return;
  await cache.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' })));
  const refs = new Set();
  for (const route of ROUTES) {
    const res = await cache.match(route);
    for (const ref of (await res.text()).match(STATIC_REF) || []) refs.add(ref);
  }
  await cache.addAll([...refs]);
  await cache.put(DONE, new Response('ok'));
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

// Only this build's cache, never one left by another version.
const saved = key => caches.match(key, { cacheName: CACHE });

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
        .catch(() => saved(url.pathname).then(hit => hit || saved('/'))),
    );
    return;
  }

  // Hashed build files never change: serve from cache first.
  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(saved(req).then(hit => hit || fetch(req).then(res => put(req, res))));
    return;
  }

  // Icons and the manifest: network first, saved copy offline. Anything else is left to the
  // browser and never stored (SR-15).
  if (PRECACHE.includes(url.pathname) && !ROUTES.includes(url.pathname)) {
    e.respondWith(fetch(req).catch(() => saved(url.pathname)));
  }
});
