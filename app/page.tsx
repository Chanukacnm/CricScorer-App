'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMatches } from '@/lib/db/hooks';
import { getDb } from '@/lib/db/schema';
import { saveLegacyMatch } from '@/lib/db/legacy';
import { sampleMatch } from '@/lib/scoring';
import type { Match } from '@/lib/domain/types';

const resultText = (m: Match) => (m.result ? ('text' in m.result ? m.result.text : m.result.reason) : null);

export default function Home() {
  const router = useRouter();
  const matches = useMatches();
  const names = useLiveQuery(async () => new Map((await getDb().teams.toArray()).map(t => [t.id, t.name])));
  const [err, setErr] = useState('');

  const sample = () => saveLegacyMatch(sampleMatch())
    .then(id => router.push(`/match?id=${id}`))
    .catch(e => setErr(`Could not load the sample match. ${e instanceof Error ? e.message : String(e)}`));

  const name = (id: string) => names?.get(id) ?? 'Unknown team';
  const card = (m: Match) => (
    <li key={m.id}>
      <Link className="mcard" href={`/match?id=${m.id}`}>
        <b>{name(m.teamA)} v {name(m.teamB)}</b>
        <span className="note">{m.overs} overs a side · {resultText(m) ?? (m.status === 'scheduled' ? 'Not started' : 'In progress')}</span>
        <span className="btn pri">{m.status === 'completed' ? 'View' : m.status === 'scheduled' ? 'Set up' : 'Resume'}</span>
      </Link>
    </li>
  );

  const live = matches?.filter(m => m.status === 'live') ?? [];
  // The nearest date first, and matches without a date last ('9' sorts after every year).
  const next = matches?.filter(m => m.status === 'scheduled').sort((a, b) => (a.startsAt ?? '9').localeCompare(b.startsAt ?? '9')) ?? [];
  const done = matches?.filter(m => m.status === 'completed' || m.status === 'abandoned') ?? [];

  return (
    <main className="band">
      <div className="wrap">
        {err && <p className="errbar" role="alert">{err}</p>}
        <div className="row">
          <Link className="btn pri" href="/match?new=1">New match</Link>
          <button className="btn" type="button" onClick={sample}>Load sample match</button>
        </div>
        {matches === undefined && <p className="note">Loading matches from this device.</p>}
        {matches?.length === 0 && (
          <section className="card mt">
            <h2>No matches yet</h2>
            <p className="note">Score a cricket match ball by ball. Everything is saved on this device and works without internet. Start a new match, or load a sample match to look around.</p>
          </section>
        )}
        {live.length > 0 && <section className="mt"><h2>Live matches</h2><ul className="mlist">{live.map(card)}</ul></section>}
        {next.length > 0 && <section className="mt"><h2>Upcoming matches</h2><ul className="mlist">{next.map(card)}</ul></section>}
        {done.length > 0 && <section className="mt"><h2>Completed matches</h2><ul className="mlist">{done.map(card)}</ul></section>}
      </div>
    </main>
  );
}
