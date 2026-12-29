'use client';

import { useState } from 'react';
import { swapTeams } from '@/lib/db/knockout';
import type { Team } from '@/lib/domain/types';

interface Props { tournamentId: string; draw: string[]; teams: Team[]; busy: boolean; run: (work: () => Promise<void>) => void; onCancel: () => void }

/** Two teams of the draw change places. */
export default function SwapTeams({ tournamentId, draw, teams, busy, run, onCancel }: Props) {
  const [seen] = useState(draw); // another tab can change the draw while this form is open
  const [pair, setPair] = useState(['', '']);
  return (
    <form className="mt" aria-label="Swap two teams" onSubmit={(e) => { e.preventDefault(); run(() => swapTeams(tournamentId, seen, pair[0], pair[1])); }}>
      <p id="swap-note" className="full">The two teams change places. Dates and grounds stay with the matches. If you have set players or toss for their matches, you must set them again.</p>
      {['First team', 'Second team'].map((label, i) => (
        <div key={label}>
          <label htmlFor={`swap${i}`}>{label}</label>
          <select id={`swap${i}`} required autoFocus={i === 0} aria-describedby={i === 0 ? 'swap-note' : undefined} value={pair[i]} onChange={(e) => setPair(pair.map((x, j) => (j === i ? e.target.value : x)))}>
            <option value="">Choose a team</option>
            {teams.filter((t) => t.id !== pair[1 - i]).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
      ))}
      <div className="row full">
        <button type="submit" className="btn pri" disabled={busy}>Swap teams</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
