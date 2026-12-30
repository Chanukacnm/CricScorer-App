import { FIELDED, wicketsOn } from '@/lib/domain/actions';
import { calc, WICKET_NAMES, XN } from '@/lib/domain/engine';
import NoteField from './NoteField';
import type { Actions, UI, WicketDraft } from './Scorer';

const FIELDER_LABEL = { caught: 'Who took the catch', run_out: 'Who made the run out', stumped: 'Who made the stumping' } as Record<WicketDraft['t'], string>;

/** Asks how the batter got out. A fielder is never guessed: only the keeper is offered first, for a stumping. */
export default function WicketPanel({ s, wk, pad }: { s: UI; wk: WicketDraft; pad: Actions }) {
  const m = s.m, k = m.inn.length - 1, inn = m.inn[k], c = calc(m, k), side = m.cfg.teams[inn.bowl];
  const types = wicketsOn(s.x ?? 'none', inn.free);
  const t = types.includes(wk.t) ? wk.t : types[0], runOut = t === 'run_out', fielded = FIELDED.includes(t);
  // The bowler takes a catch as "Caught and bowled", and cannot stump.
  const fielders = side.xi.filter((p, i) => runOut || i !== inn.bw);
  const keeper = t === 'stumped' ? fielders.find((p) => p.id === side.keeper)?.id : undefined;
  const fielder = fielded ? (wk.f === undefined ? keeper : wk.f) : null;
  const on = [...(s.x ? [XN[s.x].toLowerCase()] : []), ...(inn.free ? ['free hit'] : [])];
  const set = (patch: Partial<WicketDraft>) => pad.show({ wk: { ...wk, t, ...patch } });
  return (
    <>
      <h2>Wicket{on.length > 0 && ` on a ${on.join(', ')}`}</h2>
      <p className="lbl">How out</p>
      <div className="opts" role="group" aria-label="How out">
        {types.map((v) => (
          <button key={v} aria-pressed={t === v} onClick={() => { if (v !== t) set({ t: v, f: undefined }); }}>{WICKET_NAMES[v]}</button>
        ))}
      </div>
      {runOut && (
        <>
          <p className="lbl">Who is out</p>
          <div className="opts" role="group" aria-label="Who is out">
            {(['st', 'ns'] as const).map((w) => (
              <button key={w} aria-pressed={wk.who === w} onClick={() => set({ who: w })}>
                {c.B[inn[w]!].n}<small>{w === 'st' ? 'striker' : 'non-striker'}</small>
              </button>
            ))}
          </div>
          <p className="lbl">Runs completed before the run out</p>
          <div className="opts" role="group" aria-label="Runs completed before the run out">
            {[0, 1, 2, 3].map((r) => (
              <button key={r} aria-pressed={wk.r === r} onClick={() => set({ r })}>{r}</button>
            ))}
          </div>
        </>
      )}
      {fielded && (
        <>
          <p className="lbl">{FIELDER_LABEL[t]}</p>
          <div className="opts" role="group" aria-label={FIELDER_LABEL[t]}>
            {fielders.map((p) => (
              <button key={p.id} aria-pressed={fielder === p.id} onClick={() => set({ f: p.id })}>
                {p.name}{p.id === side.keeper && <small>keeper</small>}
              </button>
            ))}
            <button aria-pressed={fielder === null} onClick={() => set({ f: null })}>Not recorded</button>
          </div>
        </>
      )}
      {fielder === undefined && <p className="hint" id="wk-need">Choose the fielder, or &quot;Not recorded&quot;.</p>}
      <NoteField note={s.note} pad={pad} />
      <div className="tools">
        <button className="btn red" disabled={fielder === undefined} aria-describedby={fielder === undefined ? 'wk-need' : undefined}
          onClick={() => pad.ball({
            runs: runOut ? wk.r : 0, extra: s.x ?? 'none', boundary: false,
            wicket: { type: t, playerOut: c.B[runOut ? inn[wk.who]! : inn.st!].id, ...(fielder && { fielder }) },
          })}>Confirm wicket</button>
        <button onClick={() => pad.show({ wk: null })}>Cancel</button>
      </div>
    </>
  );
}
