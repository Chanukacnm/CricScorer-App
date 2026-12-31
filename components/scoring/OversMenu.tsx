import { useState } from 'react';
import { reduceOvers, stopMatch } from '@/lib/domain/actions';
import { oversStarted, pl, target } from '@/lib/domain/engine';
import type { Actions, UI } from './Scorer';

/** Digits only: an empty field or "7.5" gives NaN, and the action refuses it with a message. */
const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN);
const digits = { inputMode: 'numeric', maxLength: 3, autoComplete: 'off' } as const;

/** Fewer overs, for example after rain. In the 2nd innings with the choice of the target. */
export function ReduceOvers({ s: { m }, pad }: { s: UI; pad: Actions }) {
  const [overs, setOvers] = useState(''), [aim, setAim] = useState<'keep' | 'new' | null>(null), [runs, setRuns] = useState('');
  const second = m.inn.length === 2, inn = m.inn[m.inn.length - 1], least = Math.max(1, oversStarted(inn));
  if (least >= inn.overs) return <p className="note">The overs cannot be reduced any more.</p>;
  return (
    <>
      <label className="ballnote">
        New overs for {second ? 'this innings' : 'each innings'} ({least === inn.overs - 1 ? least : `${least} to ${inn.overs - 1}`})
        <input {...digits} value={overs} onChange={(e) => setOvers(e.target.value)} />
      </label>
      {second && (
        <div className="opts mt" role="group" aria-label="Target">
          <button aria-pressed={aim === 'keep'} onClick={() => setAim('keep')}>Keep target<small>{pl(target(m), 'run')}</small></button>
          <button aria-pressed={aim === 'new'} onClick={() => setAim('new')}>New target<small>you type it</small></button>
        </div>
      )}
      {aim === 'new' && <label className="ballnote">New target (runs to win)<input {...digits} value={runs} onChange={(e) => setRuns(e.target.value)} /></label>}
      <div className="tools">
        <button disabled={!overs || (second && !aim) || (aim === 'new' && !runs)}
          onClick={() => pad.act((n) => reduceOvers(n, whole(overs), aim === 'new' ? whole(runs) : aim ?? undefined))}>Reduce overs</button>
      </div>
    </>
  );
}

const STOPS = [['no_result', 'No result', 'play had started'], ['abandoned', 'Abandoned', 'match called off']] as const;

/** Ends the match without a winner. */
export function StopMatch({ pad }: { pad: Actions }) {
  const [kind, setKind] = useState<'no_result' | 'abandoned' | null>(null), [why, setWhy] = useState('');
  return (
    <>
      <div className="opts" role="group" aria-label="How the match ends">
        {STOPS.map(([v, label, what]) => <button key={v} aria-pressed={kind === v} onClick={() => setKind(v)}>{label}<small>{what}</small></button>)}
      </div>
      <label className="ballnote">Reason, for example rain<input value={why} maxLength={140} autoComplete="off" onChange={(e) => setWhy(e.target.value)} /></label>
      <div className="tools"><button className="btn red" disabled={!kind || !why.trim()} onClick={() => pad.act((n) => stopMatch(n, kind!, why))}>End match</button></div>
    </>
  );
}
