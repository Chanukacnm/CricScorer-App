'use client';

import { useEffect, useState } from 'react';
import { LegacyMigrationError, migrateLegacy } from '@/lib/db/legacy';
import { openDb } from '@/lib/db/schema';
import { cardText } from '@/lib/scoring';

// One run per page load, even when React runs the effect twice in development.
let started: Promise<unknown> | null = null;

/**
 * Opens the database and moves the old localStorage match into it once. Shows a banner if
 * either fails; never falls back silently. An old match that can be read but not moved is
 * still shown as a text scorecard, because no other screen can open it.
 */
export default function Startup() {
  const [err, setErr] = useState<unknown>(null);
  useEffect(() => {
    started ??= openDb().then(() => migrateLegacy(localStorage));
    started.catch(e => {
      console.error('CricScorer: start-up failed', e);
      setErr(e);
    });
  }, []);
  if (!err) return null;
  const old = err instanceof LegacyMigrationError ? err.match : null;
  return (
    <div className="band">
      <div className="errbar wrap" role="alert">
        {err instanceof Error ? err.message : String(err)}
        {!(err instanceof LegacyMigrationError) && ' Allow site data for this site, or use another browser. Scores cannot be saved until then.'}
        {old && (
          <details>
            <summary>Show the old match scorecard</summary>
            <pre className="oldcard">{cardText(old)}</pre>
          </details>
        )}
      </div>
    </div>
  );
}
