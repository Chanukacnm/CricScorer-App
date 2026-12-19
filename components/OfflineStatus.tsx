'use client';

import { useEffect, useState } from 'react';

// Must match CACHE in public/sw.js.
const CACHE = 'cricscorer-v2';

/**
 * Registers the service worker (production only) and shows whether the app
 * is online, and whether it is ready to work offline.
 */
export default function OfflineStatus() {
  const [online, setOnline] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);

    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then(async () => {
          // The first visit loads its scripts before the worker is active,
          // so copy what this page already loaded into the offline cache.
          const urls = performance.getEntriesByType('resource')
            .map(e => e.name)
            .filter(u => new URL(u).origin === location.origin && new URL(u).pathname.startsWith('/_next/static/'));
          const cache = await caches.open(CACHE);
          await Promise.all([...new Set(['/', ...urls])].map(u => cache.add(u).catch(err => {
            console.error(`CricScorer: could not cache ${u} for offline use`, err);
          })));
          setReady(true);
        })
        .catch(err => console.error('CricScorer: offline mode could not be set up', err));
    }
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const label = !online ? 'Offline · scores saved on this device' : ready ? 'Online · works offline' : 'Online';
  return <span className={`net ${online ? '' : 'off'}`} role="status"><i />{label}</span>;
}
