import { bowlerBlocked, bringIn, endInnings, setBowler, startSuperOver, swapStrike, undoEvents } from '@/lib/domain/actions';
import { calc, liveEvents, mayBat, onlyHurtLeft, ovs, resultText, XN, type Extra } from '@/lib/domain/engine';
import Link from 'next/link';
import MatchMenu from './MatchMenu';
import NoteField from './NoteField';
import type { Actions, UI } from './Scorer';
import WicketPanel from './WicketPanel';

/** What Undo removes, for its button. */
const UNDO: Partial<Record<string, string>> = { ball: 'ball', retire: 'retirement', penalty: 'penalty', innings_end: 'end of innings', reduce: 'change of overs', result_override: 'end of match', super_over_start: 'super over start' };

interface Props { s: UI; pad: Actions; onCopy: () => void; copyMsg: string }

export default function Pad({ s, pad, onCopy, copyMsg }: Props) {
  const m = s.m, k = m.inn.length - 1, inn = m.inn[k], c = calc(m, k);
  const T = m.cfg.teams;
  // Without a stored toss the first event says who bats first, so it must stay.
  const canUndo = liveEvents(s.events).length > (m.cfg.first ? 0 : 1);
  const undoText = `Undo last ${UNDO[undoEvents(s.events)[0]?.kind] ?? 'choice'}`;
  // On the screen that scores a ball, a plain Undo is the last ball or choice.
  const undoShort = ['retire', 'penalty', 'innings_end', 'reduce'].includes(undoEvents(s.events)[0]?.kind) ? undoText : 'Undo';
  const undoButton = canUndo && <button onClick={pad.undo}>{undoText}</button>;

  if (m.result) {
    const tie = m.result.kind === 'tie';
    return (
      <>
        <p className="result">{resultText(m.result)}</p>
        <p className="note">Full figures are on the Scorecard tab.</p>
        {tie && <p className="hint">A super over can decide the match: 1 over and up to 3 batters for each side. {T[inn.bat].name} bats first.</p>}
        <div className="tools">
          {tie && <button className="btn pri" onClick={() => pad.act(startSuperOver)}>{inn.so ? 'Play another super over' : 'Play super over'}</button>}
          {undoButton}
          <button onClick={onCopy}>Copy scorecard</button>
          <Link className={tie ? 'btn' : 'btn pri'} href="/match?new=1">New match</Link>
        </div>
        {copyMsg && <p className="note" role="status">{copyMsg}</p>}
      </>
    );
  }

  if (s.menu) return <MatchMenu s={s} pad={pad} />;
  // Without a stored toss the first batter must come before anything else.
  const more = (m.cfg.first || liveEvents(s.events).length > 0) && <button onClick={() => pad.show({ menu: true })}>More</button>;

  if (inn.st == null || inn.ns == null) {
    // A retirement after the last ball, else the last wicket.
    const left = inn.marks.findLast(x => x.k !== 'pen' && x.at === inn.ev.length), lastOut = c.fow.at(-1);
    const hurt = left?.k === 'hurt' ? c.B[left.who].n : null, opening = !inn.ev.length && !left, onlyHurt = onlyHurtLeft(m, inn);
    return (
      <>
        <h2>{opening ? `${inn.so ? 'Super over' : 'Opening'} batters · ${T[inn.bat].name}` : 'Next batter'}</h2>
        <p className="hint">{opening ? (inn.st == null ? 'Who faces the first ball?' : 'Who is at the other end?') : `${hurt ? `${hurt} is retired hurt. ` : lastOut ? `${lastOut.n} is out. ` : ''}${onlyHurt ? 'Only retired hurt batters are left. Does one come back?' : 'Who comes in?'}`}</p>
        <div className="opts">
          {c.B.map((b, i) => mayBat(inn, i) && (
            <button key={b.id} onClick={() => pad.act(n => bringIn(n, b.id))}>{b.n}{b.hurt && <small>retired hurt, {b.r} ({b.b})</small>}</button>
          ))}
        </div>
        <div className="tools">
          {undoButton}
          {onlyHurt && <button onClick={() => pad.act(endInnings)}>End innings</button>}
          {more}
        </div>
      </>
    );
  }

  if (inn.bw == null || s.pick) {
    return (
      <>
        <h2>{c.legal ? 'Bowler for the next over' : `${inn.so ? 'Super over' : 'Opening'} bowler · ${T[inn.bowl].name}`}</h2>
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
        <div className="tools">{undoButton}{more}</div>
      </>
    );
  }

  if (s.wk) return <WicketPanel s={s} wk={s.wk} pad={pad} />;

  const byeMode = s.x === 'b' || s.x === 'lb', canBeFour = !s.x || s.x === 'nb';
  return (
    <>
      <h2>Score this ball</h2>
      <div role="status">{inn.free && <p className="hint"><b>Free hit.</b> The batter can only be run out.</p>}</div>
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
        <button onClick={pad.undo} disabled={!canUndo}>{undoShort}</button>
        <button onClick={() => pad.act(swapStrike)}>Swap strike</button>
        <button disabled={c.cur.b.length > 0} title={c.cur.b.length ? 'Only before the first ball of an over' : undefined}
          onClick={() => pad.show({ pick: true })}>Change bowler</button>
        <button aria-pressed={canBeFour && s.allRun} disabled={!canBeFour} onClick={() => pad.show({ allRun: !s.allRun })}>All run, no boundary</button>
        {more}
      </div>
      <NoteField note={s.note} pad={pad} />
    </>
  );
}
