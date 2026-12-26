'use client';

import { useRef, useState, type FormEvent } from 'react';
import { addPlayers } from '@/lib/db/repo';
import { parseNames, PlayerNamesError } from '@/lib/domain/playerNames';

/** Adds many new players to a squad at once. `onAdded` gets their ids, in the order of the list. */
export default function NamesBox({ teamId, onAdded, onCancel }: {
  teamId: string; onAdded?: (ids: string[]) => void; onCancel?: () => void;
}) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const saving = useRef(false);
  const count = parseNames(text).length;
  const players = (n: number) => `${n} ${n === 1 ? 'player' : 'players'}`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving.current) return; // a second fast tap
    saving.current = true;
    setError('');
    setDone('');
    try {
      const ids = await addPlayers(teamId, parseNames(text));
      setText('');
      setDone(`${players(ids.length)} added.`);
      onAdded?.(ids);
    } catch (err) {
      if (!(err instanceof PlayerNamesError)) console.error('CricScorer: could not add the players', teamId, err);
      setError(err instanceof PlayerNamesError ? err.message : 'The players could not be added. Please try again.');
    } finally {
      saving.current = false;
    }
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Add new players" className="mt">
      <div className="full">
        <label htmlFor="names">New players (one full name on each line)</label>
        <textarea id="names" rows={5} style={{ minHeight: 130 }} value={text} aria-invalid={!!error} aria-describedby="names-note"
          onChange={(e) => { setText(e.target.value); setError(''); setDone(''); }} />
        <p className="err" role="alert">{error}</p>
        <p className="note" id="names-note">
          Each name becomes a new player: batter, bats right, no bowling style. You can change these on the player page.
          If a player is already in another team, use Add players on the team page.
        </p>
        <div className="row">
          <button type="submit" className="btn pri"
            // The second tap of a double tap can come after the save, when the box is empty.
            onClick={(e) => { if (e.detail > 1) e.preventDefault(); }}>{count ? `Add ${players(count)}` : 'Add new players'}</button>
          {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
          <span role="status">{done}</span>
        </div>
      </div>
    </form>
  );
}
