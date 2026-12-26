import type { SquadEntry } from '@/lib/db/repo';
import type { TeamKey } from '@/lib/domain/scoring';
import type { Draft, SideDraft } from './draft';

interface Props {
  d: Draft; names: Record<TeamKey, string>; squads: Record<TeamKey, SquadEntry[] | undefined>;
  setSide: (k: TeamKey, patch: Partial<SideDraft>) => void; onNew: (k: TeamKey, what: 'player' | 'names') => void;
}

export default function XiStep({ d, names, squads, setSide, onNew }: Props) {
  return (['A', 'B'] as const).map((k) => {
    const { xi } = d[k], squad = squads[k]?.map((e) => e.player), away = d[k === 'A' ? 'B' : 'A'].xi;
    return (
      <section className="card" key={k} aria-label={names[k]}>
        <h3>{names[k]} · {xi.length} chosen</h3>
        {squad && squad.length < 2 && <p className="hint">This squad has fewer than 2 players. Add new players.</p>}
        <div className="opts pick">
          {squad?.map((p) => (
            <button key={p.id} type="button" aria-pressed={xi.includes(p.id)} disabled={away.includes(p.id)}
              onClick={() => setSide(k, { xi: xi.includes(p.id) ? xi.filter((id) => id !== p.id) : [...xi, p.id] })}>
              {p.fullName}{away.includes(p.id) && <small>in the other team</small>}
            </button>
          ))}
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={() => onNew(k, 'player')}>New player</button>
          <button type="button" className="btn" onClick={() => onNew(k, 'names')}>Add many names</button>
        </div>
        {([['captain', 'Captain'], ['keeper', 'Wicket-keeper']] as const).map(([field, label]) => (
          <div className="mt" key={field}>
            <label htmlFor={field + k}>{label}</label>
            <select id={field + k} value={d[k][field]} onChange={(e) => setSide(k, { [field]: e.target.value })}>
              <option value="">Choose from the playing XI</option>
              {squad?.filter((p) => xi.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
            </select>
          </div>
        ))}
      </section>
    );
  });
}
