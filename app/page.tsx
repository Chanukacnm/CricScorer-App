'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import MatchCard from '@/components/matches/MatchCard';
import { useMatches, useTournaments } from '@/lib/db/hooks';
import { getDb } from '@/lib/db/schema';
import { saveLegacyMatch } from '@/lib/db/legacy';
import { sampleMatch } from '@/lib/scoring';
import type { Match } from '@/lib/domain/types';

export default function Home() {
  const router = useRouter();
  const matches = useMatches(), cups = useTournaments();
  const names = useLiveQuery(async () => new Map((await getDb().teams.toArray()).map(t => [t.id, t.name])));
  const [err, setErr] = useState('');

  const sample = () => saveLegacyMatch(sampleMatch())
    .then(id => router.push(`/match?id=${id}`))
    .catch(e => setErr(`Could not load the sample match. ${e instanceof Error ? e.message : String(e)}`));

  const card = (m: Match) => <MatchCard key={m.id} match={m} names={names} info={`${m.overs} overs a side`} />;

  const live = matches?.filter(m => m.status === 'live') ?? [];
  // The nearest date first, and matches without a date last ('9' sorts after every year).
  // Fixtures of a tournament are on its page: there can be hundreds.
  const next = matches?.filter(m => m.status === 'scheduled' && m.tournamentId === null).sort((a, b) => (a.startsAt ?? '9').localeCompare(b.startsAt ?? '9')) ?? [];
  const done = matches?.filter(m => m.status === 'completed' || m.status === 'abandoned') ?? [];
  const fixtures = matches?.some(m => m.status === 'scheduled' && cups?.some(c => c.tournament.id === m.tournamentId));

  return (
    <main className="band">
      <div className="wrap">
        {err && <p className="errbar" role="alert">{err}</p>}
        <div className="row">
          <Link className="btn pri" href="/match?new=1">New match</Link>
          <button className="btn" type="button" onClick={sample}>Load sample match</button>
        </div>
        {matches === undefined && <p className="note">Loading matches from this device.</p>}
        {matches && cups && !fixtures && live.length + next.length + done.length === 0 && (
          <section className="card mt">
            <h2>No matches yet</h2>
            <p className="note">Score a cricket match ball by ball. Everything is saved on this device and works without internet. Start a new match, or load a sample match to look around.</p>
          </section>
        )}
        {fixtures && <p className="note">Tournament matches that have not started are in <Link href="/tournaments">Tournaments</Link>.</p>}
        {live.length > 0 && <section className="mt"><h2>Live matches</h2><ul className="mlist">{live.map(card)}</ul></section>}
        {next.length > 0 && <section className="mt"><h2>Upcoming matches</h2><ul className="mlist">{next.map(card)}</ul></section>}
        {done.length > 0 && <section className="mt"><h2>Completed matches</h2><ul className="mlist">{done.map(card)}</ul></section>}
      </div>
    </main>
  );
}
