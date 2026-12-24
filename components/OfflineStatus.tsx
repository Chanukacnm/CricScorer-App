'use client';

import { useEffect, useState } from 'react';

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
      // The build id is part of the address, so each deploy installs its own worker and cache.
      navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`)
        .then(reg => {
          const worker = reg.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'redundant') console.error('CricScorer: this version could not be saved for offline use');
          });
          // A worker becomes active only after it has saved every page.
          return navigator.serviceWorker.ready;
        })
        .then(() => setReady(true))
        .catch(err => console.error('CricScorer: offline mode could not be set up', err));
    }
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const label = !online ? 'Offline · scores saved on this device' : ready ? 'Online · works offline' : 'Online';
  return <span className={`net ${online ? '' : 'off'}`} role="status"><i />{label}</span>;
}
