import { bowlerBlocked, bringIn, playBall, setBowler, swapStrike } from '@/lib/domain/actions';
import { calc, liveEvents, ovs, resultText, WICKET_NAMES, XN, type Extra } from '@/lib/domain/engine';
import type { Dismissal } from '@/lib/domain/types';
import Link from 'next/link';
import type { Actions, UI } from './Scorer';

const TYPES: Dismissal[] = ['bowled', 'caught', 'lbw', 'run_out', 'stumped', 'hit_wicket'];

interface Props { s: UI; pad: Actions; onCopy: () => void; copyMsg: string }

export default function Pad({ s, pad, onCopy, copyMsg }: Props) {
  const m = s.m, k = m.inn.length - 1, inn = m.inn[k], c = calc(m, k);
  const T = m.cfg.teams;
  // Without a stored toss the first event says who bats first, so it must stay.
  const canUndo = liveEvents(s.events).length > (m.cfg.first ? 0 : 1);
  const undoButton = canUndo && <div className="tools"><button onClick={pad.undo}>Undo last {m.inn[0].ev.length ? 'ball' : 'choice'}</button></div>;

  if (m.result) {
    return (
      <>
        <p className="result">{resultText(m.result)}</p>
        <p className="note">Full figures are on the Scorecard tab.</p>
        <div className="tools">
          <button onClick={pad.undo}>Undo last ball</button>
          <button onClick={onCopy}>Copy scorecard</button>
          <Link className="btn pri" href="/match?new=1">New match</Link>
        </div>
        {copyMsg && <p className="note" role="status">{copyMsg}</p>}
      </>
    );
  }

  if (inn.st == null || inn.ns == null) {
    const lastOut = c.fow.at(-1), opening = !inn.ev.length;
    return (
      <>
        <h2>{opening ? `Opening batters · ${T[inn.bat].name}` : 'Next batter'}</h2>
        <p className="hint">{opening ? (inn.st == null ? 'Who faces the first ball?' : 'Who is at the other end?') : `${lastOut ? `${lastOut.n} is out. ` : ''}Who comes in?`}</p>
        <div className="opts">
          {c.B.map(b => b.in ? null : (
            <button key={b.id} onClick={() => pad.act(n => bringIn(n, b.id))}>{b.n}</button>
          ))}
        </div>
        {undoButton}
      </>
    );
  }

  if (inn.bw == null || s.pick) {
    return (
      <>
        <h2>{c.legal ? 'Bowler for the next over' : `Opening bowler · ${T[inn.bowl].name}`}</h2>
        {c.legal > 0 && <p className="hint">Over {c.overs.length} done. Ends change, choose the next bowler.</p>}
        <div className="opts">
          {c.W.map((w, i) => {
            const blocked = bowlerBlocked(m, w.id);
            return (
              <button key={w.id} disabled={blocked !== null}
                onClick={() => (i === inn.bw ? pad.show({ pick: false }) : pad.act(n => setBowler(n, w.id)))}>
                {w.n}
                <small>
                  {w.bl ? `${ovs(w.bl)}-${w.m}-${w.r}-${w.w}` : 'not bowled'}
                  {blocked && ` · ${blocked}`}
                </small>
              </button>
            );
          })}
        </div>
        {undoButton}
      </>
    );
  }

  if (s.wk) {
    const wk = s.wk;
    const types: Dismissal[] = s.x === 'wd' ? ['stumped', 'run_out', 'hit_wicket'] : s.x ? ['run_out'] : TYPES;
    const t = types.includes(wk.t) ? wk.t : types[0];
    const ro = t === 'run_out';
    return (
      <>
        <h2>Wicket{s.x ? ` on a ${XN[s.x].toLowerCase()}` : ''}</h2>
        <p className="lbl">How out</p>
        <div className="opts">
          {types.map(v => (
            <button key={v} aria-pressed={t === v} onClick={() => pad.show({ wk: { ...wk, t: v } })}>{WICKET_NAMES[v]}</button>
          ))}
        </div>
        {ro && (
          <>
            <p className="lbl">Who is out</p>
            <div className="opts">
              {(['st', 'ns'] as const).map(w => (
                <button key={w} aria-pressed={wk.who === w} onClick={() => pad.show({ wk: { ...wk, who: w } })}>
                  {c.B[w === 'st' ? inn.st! : inn.ns!].n}<small>{w === 'st' ? 'striker' : 'non-striker'}</small>
                </button>
              ))}
            </div>
            <p className="lbl">Runs completed before the run out</p>
            <div className="opts">
              {[0, 1, 2, 3].map(r => (
                <button key={r} aria-pressed={wk.r === r} onClick={() => pad.show({ wk: { ...wk, r } })}>{r}</button>
              ))}
            </div>
          </>
        )}
        <div className="tools">
          <button className="btn red" onClick={() => pad.act(n => playBall(n, {
            runs: ro ? wk.r : 0, extra: s.x ?? 'none', boundary: false,
            wicket: { type: t, playerOut: c.B[ro && wk.who === 'ns' ? inn.ns! : inn.st!].id },
          }))}>Confirm wicket</button>
          <button onClick={() => pad.show({ wk: null })}>Cancel</button>
        </div>
      </>
    );
  }

  const byeMode = s.x === 'b' || s.x === 'lb';
  return (
    <>
      <h2>Score this ball</h2>
      <p className="lbl">
        {c.W[inn.bw].n} to {c.B[inn.st].n}
        {s.x && <> · <b>{XN[s.x]}</b> selected, now tap the runs</>}
      </p>
      <div className="xrow">
        {(Object.keys(XN) as Extra[]).map(x => (
          <button key={x} aria-pressed={s.x === x} onClick={() => pad.show({ x: s.x === x ? null : x })}>{XN[x]}</button>
        ))}
      </div>
      <div className="runs">
        {[0, 1, 2, 3, 4, 6, 5].map(r => (
          <button key={r} className={r === 4 ? 'b4' : r === 6 ? 'b6' : ''} disabled={byeMode && r === 0}
            aria-label={`${r} runs`} onClick={() => pad.tapRuns(r)}>{r}</button>
        ))}
        <button className="out" onClick={pad.openWicket}>Wicket</button>
      </div>
      <div className="tools">
        <button onClick={pad.undo} disabled={!canUndo}>Undo</button>
        <button onClick={() => pad.act(swapStrike)}>Swap strike</button>
        <button disabled={c.cur.b.length > 0} title={c.cur.b.length ? 'Only before the first ball of an over' : undefined}
          onClick={() => pad.show({ pick: true })}>Change bowler</button>
      </div>
    </>
  );
}
