'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import PlayerForm from '@/components/players/PlayerForm';
import { usePlayer, usePlayerTeams } from '@/lib/db/hooks';
import { archive } from '@/lib/db/repo';

function PlayerPage() {
  const router = useRouter();
  const id = useSearchParams().get('id');
  const player = usePlayer(id);
  const teams = usePlayerTeams(id);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (player === undefined) return <p className="note">Loading player…</p>;
  if (player === null || player.deletedAt !== null) {
    return (
      <p className="note">
        This player was not found. <Link href="/players">Back to players</Link>
      </p>
    );
  }

  async function doArchive() {
    if (!player) return;
    setError(null);
    try {
      await archive('players', player.id);
      router.push('/players');
    } catch (e) {
      console.error('CricScorer: archive failed', e);
      setError('The player could not be archived. Please try again.');
    }
  }

  return (
    <>
      <p>
        <Link href="/players">← All players</Link>
      </p>
      <h2>{player.fullName}</h2>
      {saved && (
        <p className="hint" role="status">
          Player saved.
        </p>
      )}
      <PlayerForm key={player.rev} player={player} onSaved={() => setSaved(true)} />
      <div style={{ margin: '16px 0' }}>
        {error && (
          <p className="errbar" role="alert">
            {error}
          </p>
        )}
        {confirming ? (
          <div className="row" role="group" aria-label="Confirm archive">
            <span>Archive this player? They will be hidden from lists.</span>
            <button type="button" className="btn red" onClick={doArchive}>
              Yes, archive
            </button>
            <button type="button" className="btn" onClick={() => setConfirming(false)}>
              Keep player
            </button>
          </div>
        ) : (
          <button type="button" className="btn" onClick={() => setConfirming(true)}>
            Archive player
          </button>
        )}
      </div>
      <section className="card" aria-label="Teams">
        <h3>Teams</h3>
        {teams && teams.length === 0 && <p className="note">This player is not in any team yet.</p>}
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {(teams ?? []).map((t) => (
            <li key={t.id} style={{ padding: '6px 0' }}>
              <Link href={`/team?id=${encodeURIComponent(t.id)}`}>{t.name}</Link>
            </li>
          ))}
        </ul>
      </section>
      {/* M4: career stats and last 10 innings (FR-23 to FR-25) go here. No numbers until the stats module exists. */}
    </>
  );
}

export default function Page() {
  return (
    <main className="band">
      <div className="wrap">
        <Suspense fallback={<p className="note">Loading player…</p>}>
          <PlayerPage />
        </Suspense>
      </div>
    </main>
  );
}
