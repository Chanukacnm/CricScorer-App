'use client';

import { useEffect } from 'react';

/** Shown inside the app shell when a page fails, for example when the browser blocks the local database. */
export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error('CricScorer: page failed', error), [error]);
  return (
    <main className="band">
      <div className="wrap">
        <h2>This page cannot be shown</h2>
        <p className="note">{error.message}</p>
        <button type="button" className="btn pri" onClick={reset}>Try again</button>
      </div>
    </main>
  );
}
