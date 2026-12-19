'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { get, listEvents } from '@/lib/db/repo';
import { getDb } from '@/lib/db/schema';
import { saveLegacyMatch, toLegacyMatch } from '@/lib/db/legacy';
import { newMatch, sampleMatch } from '@/lib/scoring';
import Scorer from '@/components/scoring/Scorer';
import Setup, { defaultDraft, type Draft } from '@/components/Setup';

function NewMatch() {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(defaultDraft);
  const [err, setErr] = useState('');
  return (
    <main className="band">
      <div className="wrap">
        {err && <p className="errbar" role="alert">{err}</p>}
        <Setup draft={draft}
          onDraft={(id, v) => setDraft(d => ({ ...d, [id]: v }))}
          onStart={cfg => saveLegacyMatch(newMatch(cfg)).then(id => router.push(`/match?id=${id}`)).catch(e => setErr(`Could not create the match. ${e instanceof Error ? e.message : String(e)}`))}
          onSample={() => saveLegacyMatch(sampleMatch()).then(id => router.push(`/match?id=${id}`)).catch(e => setErr(`Could not load the sample match. ${e instanceof Error ? e.message : String(e)}`))} />
      </div>
    </main>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <main className="band">
      <div className="wrap">
        <h2>{title}</h2>
        <p className="note">{text}</p>
        <Link className="btn pri" href="/">Go home</Link>
      </div>
    </main>
  );
}

function MatchView({ id }: { id: string }) {
  // One query reads the match, its events, teams and players, so they always agree.
  const data = useLiveQuery(async () => {
    const match = await get('matches', id);
    if (!match || match.deletedAt !== null) return null;
    try {
      const db = getDb();
      const [events, teams, players] = await Promise.all([
        listEvents(id),
        db.teams.bulkGet([match.teamA, match.teamB]),
        db.players.bulkGet([...match.xiA, ...match.xiB]),
      ]);
      return { legacy: toLegacyMatch(match, events, teams.filter(t => !!t), players.filter(p => !!p)), error: null };
    } catch (e) {
      console.error('CricScorer: could not open match', id, e);
      return { legacy: null, error: e instanceof Error ? e.message : String(e) };
    }
  }, [id]);

  if (data === undefined) return <Message title="Loading match" text="Opening the match from this device." />;
  if (data === null) return <Message title="Match not found" text="This match is not on this device. It may have been removed." />;
  if (data.error !== null || data.legacy === null) return <Message title="This match cannot be shown" text={data.error ?? 'Unknown error.'} />;
  return <Scorer key={id} matchId={id} stored={data.legacy} />;
}

function MatchPage() {
  const sp = useSearchParams();
  const id = sp.get('id');
  if (sp.get('new')) return <NewMatch />;
  if (!id) return <Message title="Match not found" text="No match was chosen." />;
  return <MatchView id={id} />;
}

export default function Page() {
  return <Suspense><MatchPage /></Suspense>;
}
