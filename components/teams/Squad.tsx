'use client';

import { useRef, useState, type FormEvent } from 'react';
import SearchBox from '@/components/ui/SearchBox';
import { usePlayers, useSquad } from '@/lib/db/hooks';
import { addToSquad, archive, create, RowValidationError } from '@/lib/db/repo';

// Quick-add defaults (descriptive, editable later on the player page):
// role batter, bats right, no bowling style, no jersey, no photo.
export default function Squad({ teamId }: { teamId: string }) {
  const squad = useSquad(teamId);
  const [search, setSearch] = useState('');
  const [picking, setPicking] = useState(false);
  const players = usePlayers(search);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const adding = useRef(false);

  const inSquad = new Set((squad ?? []).map((s) => s.player.id));

  async function run(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
    } catch (e) {
      console.error('CricScorer: squad change failed', e);
      setError(
        e instanceof RowValidationError
          ? 'Player name must be 2 to 60 characters.'
          : 'The squad could not be changed. Please try again.',
      );
    }
  }

  async function quickAdd(e: FormEvent) {
    e.preventDefault();
    if (adding.current) return; // a second fast tap must not create the player twice
    adding.current = true;
    await run(async () => {
      const p = await create('players', {
        fullName: newName.trim(),
        shortName: null,
        role: 'batter',
        batHand: 'right',
        bowlStyle: 'none',
        jersey: null,
        photoPath: null,
      });
      await addToSquad(teamId, p.id);
      setNewName('');
    });
    adding.current = false;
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
              onClick={() => run(() => archive('squadMembers', link.id))}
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

      <form onSubmit={quickAdd} style={{ marginTop: 12 }}>
        <label htmlFor="quick-player">New player (full name)</label>
        <div className="row">
          <input
            id="quick-player"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            style={{ flex: 1, minWidth: 0 }}
          />
          <button type="submit" className="btn pri">
            Add new player
          </button>
        </div>
        <p className="note">Role batter, bats right, no bowling style. You can change these on the player page.</p>
      </form>
    </section>
  );
}
