'use client';

import { Suspense, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { StorageUnavailableError } from '@/lib/db/schema';
import { loadMatch } from '@/lib/db/matchStore';
import { get } from '@/lib/db/repo';
import { loadTournament } from '@/lib/db/tournaments';
import { goesThrough } from '@/lib/domain/bracket';
import Scorer from '@/components/scoring/Scorer';
import Wizard from '@/components/match-setup/Wizard';

const Band = ({ children }: { children: ReactNode }) => <main className="band"><div className="wrap">{children}</div></main>;

function Message({ title, text, cupId }: { title: string; text: string; cupId?: string | null }) {
  return (
    <main className="band">
      <div className="wrap">
        <h2>{title}</h2>
        <p className="note">{text}</p>
        {cupId ? <Link className="btn pri" href={`/tournament?id=${cupId}`}>Back to the tournament</Link> : <Link className="btn pri" href="/">Go home</Link>}
      </div>
    </main>
  );
}

function MatchView({ id }: { id: string }) {
  // One query reads the match, its events, teams and players, so they always agree.
  const data = useLiveQuery(async () => {
    try {
      const match = await get('matches', id);
      if (match?.status === 'scheduled' && match.deletedAt === null) {
        const cup = match.tournamentId === null ? undefined : await loadTournament(match.tournamentId);
        if (cup === null) throw new Error('The tournament of this match was archived.');
        return { match, cup, row: match, stored: null, error: null };
      }
      if (match?.result?.kind === 'walk_over' && match.deletedAt === null) return { match: null, row: match, stored: null, error: null };
      const stored = await loadMatch(id);
      return stored && { match: null, row: match, stored, error: null };
    } catch (e) {
      if (e instanceof StorageUnavailableError) throw e;
      console.error('CricScorer: could not open match', id, e);
      return { match: null, row: null, stored: null, error: e instanceof Error ? e.message : String(e) };
    }
  }, [id]);

  if (data === undefined) return <Message title="Loading match" text="Opening the match from this device." />;
  if (data === null) return <Message title="Match not found" text="This match is not on this device. It may have been removed." />;
  if (data.match) return <Band><Wizard key={id} match={data.match} cup={data.cup} /></Band>;
  const { row } = data, cupId = row?.tournamentId;
  if (row?.result?.kind === 'walk_over') return <Message title={row.result.reason} text="This match was not played, so it has no scorecard." cupId={cupId} />;
  if (data.error !== null || data.stored === null) return <Message title="This match cannot be shown" text={data.error ?? 'Unknown error.'} />;
  return (
    <>
      {cupId && (
        <p className="wrap cuplink">
          <Link href={`/tournament?id=${cupId}`}>← Tournament</Link>
          {row?.stage === 'knockout' && row.result && goesThrough(row.result) === null && ' · Choose there who goes through.'}
        </p>
      )}
      <Scorer key={id} matchId={id} stored={data.stored} />
    </>
  );
}

function MatchPage() {
  const sp = useSearchParams();
  const id = sp.get('id');
  if (sp.get('new')) return <Band><Wizard /></Band>;
  if (!id) return <Message title="Match not found" text="No match was chosen." />;
  return <MatchView id={id} />;
}

export default function Page() {
  return <Suspense><MatchPage /></Suspense>;
}
