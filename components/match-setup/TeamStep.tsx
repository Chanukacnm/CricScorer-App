import { BALL_TYPES } from '@/lib/domain/schemas';
import type { TeamKey } from '@/lib/domain/scoring';
import type { BallType, Team, Tournament } from '@/lib/domain/types';
import type { Draft } from './draft';

export const BALL_LABELS: Record<BallType, string> = { tennis: 'Tennis ball', leather: 'Leather ball', other: 'Other' };

interface Props {
  d: Draft; teams: Team[]; set: (patch: Partial<Draft>) => void;
  setTeam: (k: TeamKey, id: string) => void; onNew: (k: TeamKey) => void;
  /** The tournament of this match. It sets the teams, the overs and the ball. */
  cup?: Tournament;
  /** The two teams, when the draw of a knockout sets them. */
  drawn?: string;
}

export default function TeamStep({ d, teams, set, setTeam, onNew, cup, drawn }: Props) {
  return (
    <>
      {drawn ? <p className="full"><b>{drawn}</b>. The draw sets the teams.</p> : (['A', 'B'] as const).map((k, i) => (
        <div key={k}>
          <label htmlFor={`team${k}`}>Team {i + 1}</label>
          <select id={`team${k}`} value={d[k].team} onChange={(e) => setTeam(k, e.target.value)}>
            <option value="">Choose a team</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          {!cup && <button type="button" className="btn mt" aria-label={`New team for team ${i + 1}`} onClick={() => onNew(k)}>New team</button>}
        </div>
      ))}
      {cup ? <p className="full">Overs per innings: {cup.overs}. Ball: {BALL_LABELS[cup.ballType]}. The tournament sets these.</p> : <><div>
        <label htmlFor="overs">Overs per innings</label>
        <input id="overs" type="number" min={1} max={50} inputMode="numeric" value={d.overs} onChange={(e) => set({ overs: e.target.value })} />
      </div>
      <div>
        <label htmlFor="ball">Ball</label>
        <select id="ball" value={d.ballType} onChange={(e) => set({ ballType: e.target.value as BallType })}>
          {BALL_TYPES.map((b) => <option key={b} value={b}>{BALL_LABELS[b]}</option>)}
        </select>
      </div></>}
      <div>
        <label htmlFor="ground">Ground (optional)</label>
        <input id="ground" value={d.ground} onChange={(e) => set({ ground: e.target.value })} />
      </div>
      <div>
        <label htmlFor="starts">Date and time (optional)</label>
        <input id="starts" type="datetime-local" value={d.startsAt} onChange={(e) => set({ startsAt: e.target.value })} />
      </div>
    </>
  );
}
