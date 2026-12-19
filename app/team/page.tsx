'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Squad from '@/components/teams/Squad';
import TeamForm from '@/components/teams/TeamForm';
import { useTeam } from '@/lib/db/hooks';
import { archive } from '@/lib/db/repo';

function TeamPage() {
  const router = useRouter();
  const id = useSearchParams().get('id');
  const team = useTeam(id);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (team === undefined) return <p className="note">Loading team…</p>;
  if (team === null || team.deletedAt !== null) {
    return (
      <p className="note">
        This team was not found. <Link href="/teams">Back to teams</Link>
      </p>
    );
  }

  async function doArchive() {
    if (!team) return;
    setError(null);
    try {
      await archive('teams', team.id);
      router.push('/teams');
    } catch (e) {
      console.error('CricScorer: archive failed', e);
      setError('The team could not be archived. Please try again.');
    }
  }

  return (
    <>
      <p>
        <Link href="/teams">← All teams</Link>
      </p>
      <h2>{team.name}</h2>
      {saved && (
        <p className="hint" role="status">
          Team saved.
        </p>
      )}
      <TeamForm key={team.rev} team={team} onSaved={() => setSaved(true)} />
      <div style={{ margin: '16px 0' }}>
        {error && (
          <p className="errbar" role="alert">
            {error}
          </p>
        )}
        {confirming ? (
          <div className="row" role="group" aria-label="Confirm archive">
            <span>Archive this team? It will be hidden from lists.</span>
            <button type="button" className="btn red" onClick={doArchive}>
              Yes, archive
            </button>
            <button type="button" className="btn" onClick={() => setConfirming(false)}>
              Keep team
            </button>
          </div>
        ) : (
          <button type="button" className="btn" onClick={() => setConfirming(true)}>
            Archive team
          </button>
        )}
      </div>
      <Squad teamId={team.id} />
    </>
  );
}

export default function Page() {
  return (
    <main className="band">
      <div className="wrap">
        <Suspense fallback={<p className="note">Loading team…</p>}>
          <TeamPage />
        </Suspense>
      </div>
    </main>
  );
}
