'use client';

import { useEffect, useState } from 'react';
import { LegacyMigrationError, migrateLegacy } from '@/lib/db/legacy';

// One run per page load, even when React runs the effect twice in development.
let started: Promise<string | null> | null = null;

/** Moves the old localStorage match into IndexedDB once. Shows a banner if that fails; never falls back silently. */
export default function Startup() {
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    started ??= migrateLegacy(localStorage);
    started.catch(e => {
      console.error('CricScorer: could not move the old saved match', e);
      setErr(e instanceof LegacyMigrationError ? e.message : `The local database could not be opened. ${e instanceof Error ? e.message : String(e)}`);
    });
  }, []);
  if (!err) return null;
  return (
    <div className="band">
      <p className="errbar wrap" role="alert">{err} Your old match was kept and not changed.</p>
    </div>
  );
}
