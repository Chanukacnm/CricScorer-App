import { useState } from 'react';
import { penalty, retire } from '@/lib/domain/actions';
import { calc } from '@/lib/domain/engine';
import { ReduceOvers, StopMatch } from './OversMenu';
import type { Actions, UI } from './Scorer';

const HOW = [['hurt', 'Retired hurt', 'no wicket, can come back'], ['out', 'Retired out', 'counts as a wicket']] as const;

/** What a scorer does between two balls and only now and then. Only a batter who is in can retire. */
export default function MatchMenu({ s, pad }: { s: UI; pad: Actions }) {
  const [who, setWho] = useState<string | null>(null), [how, setHow] = useState<'hurt' | 'out' | null>(null);
  const m = s.m, k = m.inn.length - 1, inn = m.inn[k], { B } = calc(m, k), T = m.cfg.teams;
  return (
    <>
      <h2>More</h2>
      {inn.st !== null && inn.ns !== null && (
        <>
          <h3>Retire batter</h3>
          <p className="lbl" id="retire-need">Choose who retires, and how.</p>
          <div className="opts" role="group" aria-label="Who retires">
            {[inn.st, inn.ns].map((i) => (
              <button key={i} aria-pressed={who === B[i].id} onClick={() => setWho(B[i].id)}>
                {B[i].n}<small>{B[i].r} ({B[i].b})</small>
              </button>
            ))}
          </div>
          <div className="opts" role="group" aria-label="How they retire">
            {HOW.map(([v, label, what]) => (
              <button key={v} aria-pressed={how === v} onClick={() => setHow(v)}>{label}<small>{what}</small></button>
            ))}
          </div>
          <div className="tools">
            <button className="btn red" disabled={!who || !how} aria-describedby={!who || !how ? 'retire-need' : undefined}
              onClick={() => pad.act((n) => retire(n, who!, how!))}>Retire batter</button>
          </div>
        </>
      )}
      <h3 className="mt">5 penalty runs</h3>
      <p className="lbl">Tap the team that gets the runs.</p>
      <div className="opts" role="group" aria-label="Who gets 5 penalty runs">
        <button onClick={() => pad.act((n) => penalty(n, 'batting'))}>{T[inn.bat].name}<small>batting now</small></button>
        <button onClick={() => pad.act((n) => penalty(n, 'bowling'))}>
          {T[inn.bowl].name}<small>{k % 2 === 0 ? 'added when they bat' : 'added to their innings'}</small>
        </button>
      </div>
      {inn.so ? <p className="note mt">To stop the super over, use Undo until the match is tied again.</p> : (
        <>
          <h3 className="mt">Fewer overs</h3>
          <ReduceOvers s={s} pad={pad} />
          <h3 className="mt">End match without a winner</h3>
          <StopMatch pad={pad} />
        </>
      )}
      <div className="tools mt"><button onClick={() => pad.show({ menu: false })}>Back to scoring</button></div>
    </>
  );
}
