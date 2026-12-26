'use client';

import { useState } from 'react';
import NamesBox from '@/components/players/NamesBox';
import SearchBox from '@/components/ui/SearchBox';
import { usePlayers, useSquad } from '@/lib/db/hooks';
import { addToSquad, archive } from '@/lib/db/repo';

export default function Squad({ teamId }: { teamId: string }) {
  const squad = useSquad(teamId);
  const [search, setSearch] = useState('');
  const [picking, setPicking] = useState(false);
  const players = usePlayers(search);
  const [error, setError] = useState<string | null>(null);

  const inSquad = new Set((squad ?? []).map((s) => s.player.id));

  async function run(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
    } catch (e) {
      console.error('CricScorer: squad change failed', e);
      setError('The squad could not be changed. Please try again.');
    }
  }

  return (
    <section className="card" aria-labelledby="squad-h">
      <h3 id="squad-h">Squad{squad ? ` (${squad.length})` : ''}</h3>
      {error && (
        <p className="errbar" role="alert">
          {error}
        </p>
      )}
      {squad && squad.length === 0 && <p className="note">No players in this squad yet.</p>}
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {(squad ?? []).map(({ link, player }) => (
          <li key={link.id} className="row" style={{ justifyContent: 'space-between', padding: '6px 0' }}>
            <span>{player.fullName}</span>
            <button
              type="button"
              className="btn"
              aria-label={`Remove ${player.fullName} from squad`}
              // New rows push the page down, so the second tap of a double tap on the names box can land here.
              onClick={(e) => { if (e.detail <= 1) void run(() => archive('squadMembers', link.id)); }}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      <div className="row" style={{ margin: '12px 0' }}>
        <button type="button" className="btn" aria-expanded={picking} onClick={() => setPicking((v) => !v)}>
          Add players
        </button>
      </div>
      {picking && (
        <div>
          <SearchBox label="Search players" value={search} onChange={setSearch} />
          {players && players.length === 0 && <p className="note">No players found.</p>}
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {(players ?? []).map((p) => (
              <li key={p.id} className="row" style={{ justifyContent: 'space-between', padding: '6px 0' }}>
                <span>{p.fullName}</span>
                {inSquad.has(p.id) ? (
                  <span className="note">In squad</span>
                ) : (
                  <button
                    type="button"
                    className="btn"
                    aria-label={`Add ${p.fullName} to squad`}
                    onClick={() => run(() => addToSquad(teamId, p.id))}
                  >
                    Add
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <NamesBox teamId={teamId} />
    </section>
  );
}
