'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BALL_LABELS } from '@/components/match-setup/TeamStep';
import FixtureList from '@/components/tournaments/FixtureList';
import Leaders from '@/components/tournaments/Leaders';
import PointsTable from '@/components/tournaments/PointsTable';
import TournamentForm, { FORMATS } from '@/components/tournaments/TournamentForm';
import { count, dates } from '@/components/tournaments/TournamentList';
import { useFiguresKept, useTournament } from '@/lib/db/hooks';
import { archive } from '@/lib/db/repo';

function TournamentPage() {
  const router = useRouter();
  const id = useSearchParams().get('id'), data = useTournament(id), kept = useFiguresKept('tournamentId', id);
  const [mode, setMode] = useState<'view' | 'edit' | 'archive'>('view');
  const [error, setError] = useState('');

  if (data === undefined) return <p className="note">Loading tournament…</p>;
  if (data === null) return <p className="note">This tournament was not found. <Link href="/tournaments">Back to tournaments</Link></p>;
  const { tournament: t, teams, matches } = data, grouped = t.format === 'groups_knockout';

  async function doArchive() {
    try {
      await archive('tournaments', t.id);
      router.push('/tournaments');
    } catch (e) {
      console.error('CricScorer: could not archive the tournament', t.id, e);
      setError('The tournament could not be archived. Please try again.');
    }
  }

  return (
    <>
      <p><Link href="/tournaments">← All tournaments</Link></p>
      <h2>{t.name}</h2>
      {mode === 'edit' ? <TournamentForm tournament={t} joined={teams} onSaved={() => setMode('view')} onCancel={() => setMode('view')} /> : (
        <>
          <p>{dates(t)} · {FORMATS[t.format]} · {count(t.overs, 'over')} · {BALL_LABELS[t.ballType]}</p>
          {grouped && <p className="note">{t.groups} groups. Go through from each group: {t.qualifyPerGroup}</p>}
          {t.format !== 'knockout' && <p className="note">Points: win {t.pointsWin}, tie {t.pointsTie}, no result {t.pointsNr}</p>}
          {(t.format === 'knockout' || (grouped && matches.length > 0)) && <FixtureList {...data} knockout />}
          {kept ? (
            <>
              {t.format !== 'knockout' && <PointsTable tournamentId={t.id} teams={teams} />}
              <Leaders tournamentId={t.id} teams={teams} />
            </>
          ) : <p className="note">Working out the figures of the matches…</p>}
          <section className="card mt" aria-labelledby="teams-h">
            <h3 id="teams-h">Teams ({teams.length})</h3>
            <ul>
              {teams.map((x) => <li key={x.id}>{x.deletedAt === null ? <Link href={`/team?id=${encodeURIComponent(x.id)}`}>{x.name}</Link> : `${x.name} (archived)`}</li>)}
            </ul>
          </section>
          <p className="note">Sign in to invite co-admins: this is coming later.</p>
          {error && <p className="errbar" role="alert">{error}</p>}
          {mode === 'view' ? (
            <div className="row">
              <button type="button" className="btn pri" onClick={() => setMode('edit')}>Edit tournament</button>
              <button type="button" className="btn" onClick={() => setMode('archive')}>Archive tournament</button>
            </div>
          ) : (
            <div className="row" role="group" aria-label="Confirm archive">
              <span>Archive this tournament? It will be hidden from the list.</span>
              <button type="button" className="btn red" onClick={doArchive}>Yes, archive</button>
              <button type="button" className="btn" onClick={() => setMode('view')}>Keep tournament</button>
            </div>
          )}
          {t.format !== 'knockout' && <FixtureList {...data} knockout={false} />}
        </>
      )}
    </>
  );
}

export default function Page() {
  return (
    <main className="band">
      <div className="wrap">
        <Suspense fallback={<p className="note">Loading tournament…</p>}><TournamentPage /></Suspense>
      </div>
    </main>
  );
}
