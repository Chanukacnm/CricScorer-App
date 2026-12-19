import { addBall, calc, ovs, quota, TYPES, undo, XN, type Extra, type WicketType } from '@/lib/scoring';
import type { UI, Update } from './Scorer';

interface Props { s: UI; update: Update; onCopy: () => void; copyMsg: string }

export default function Pad({ s, update, onCopy, copyMsg }: Props) {
  const m = s.m, k = m.inn.length - 1, inn = m.inn[k], c = calc(m, k);
  const doUndo = () => update(n => { undo(n.m); n.x = null; n.wk = null; });

  if (m.result) {
    return (
      <>
        <p className="result">{m.result}</p>
        <p className="note">Full figures are on the Scorecard tab.</p>
        <div className="tools">
          <button onClick={doUndo}>Undo last ball</button>
          <button onClick={onCopy}>Copy scorecard</button>
          <button className="btn pri" onClick={() => update(n => { n.tab = 'setup'; })}>New match</button>
        </div>
        {copyMsg && <p className="note" role="status">{copyMsg}</p>}
      </>
    );
  }

  if (inn.st == null || inn.ns == null) {
    const lastOut = c.fow.at(-1);
    return (
      <>
        <h2>Next batter</h2>
        <p className="hint">{lastOut ? `${lastOut.n} is out. ` : ''}Who comes in?</p>
        <div className="opts">
          {c.B.map((b, i) => b.in ? null : (
            <button key={i} onClick={() => update(n => {
              const ni = n.m.inn[k];
              if (ni.st == null) ni.st = i; else ni.ns = i;
            })}>{b.n}</button>
          ))}
        </div>
        <div className="tools"><button onClick={doUndo}>Undo last ball</button></div>
      </>
    );
  }

  if (inn.bw == null) {
    const last = c.overs.at(-1)?.bw, q = quota(m);
    return (
      <>
        <h2>{c.legal ? 'Bowler for the next over' : `Opening bowler · ${m.cfg.teams[inn.bowl].name}`}</h2>
        {c.legal > 0 && <p className="hint">Over {c.overs.length} done. Ends change, choose the next bowler.</p>}
        <div className="opts">
          {c.W.map((w, i) => {
            const done = Math.floor(w.bl / 6) >= q, blocked = i === last || done;
            return (
              <button key={i} disabled={blocked} onClick={() => update(n => { n.m.inn[k].bw = i; })}>
                {w.n}
                <small>
                  {w.bl ? `${ovs(w.bl)}-${w.m}-${w.r}-${w.w}` : 'not bowled'}
                  {i === last ? ' · bowled last' : done ? ' · quota done' : ''}
                </small>
              </button>
            );
          })}
        </div>
        {(c.legal > 0 || k > 0) && <div className="tools"><button onClick={doUndo}>Undo last ball</button></div>}
      </>
    );
  }

  if (s.wk) {
    const wk = s.wk;
    const types: WicketType[] = s.x === 'wd' ? ['Stumped', 'Run out', 'Hit wicket'] : s.x ? ['Run out'] : TYPES;
    const t = types.includes(wk.t) ? wk.t : types[0];
    const ro = t === 'Run out';
    return (
      <>
        <h2>Wicket{s.x ? ` on a ${XN[s.x].toLowerCase()}` : ''}</h2>
        <p className="lbl">How out</p>
        <div className="opts">
          {types.map(v => (
            <button key={v} aria-pressed={t === v} onClick={() => update(n => { n.wk!.t = v; })}>{v}</button>
          ))}
        </div>
        {ro && (
          <>
            <p className="lbl">Who is out</p>
            <div className="opts">
              {(['st', 'ns'] as const).map(w => (
                <button key={w} aria-pressed={wk.who === w} onClick={() => update(n => { n.wk!.who = w; })}>
                  {c.bat[w === 'st' ? inn.st! : inn.ns!]}<small>{w === 'st' ? 'striker' : 'non-striker'}</small>
                </button>
              ))}
            </div>
            <p className="lbl">Runs completed before the run out</p>
            <div className="opts">
              {[0, 1, 2, 3].map(r => (
                <button key={r} aria-pressed={wk.r === r} onClick={() => update(n => { n.wk!.r = r; })}>{r}</button>
              ))}
            </div>
          </>
        )}
        <div className="tools">
          <button className="btn red" onClick={() => update(n => {
            const ni = n.m.inn[k], who = ro && wk.who === 'ns' ? ni.ns! : ni.st!;
            addBall(n.m, ro ? wk.r : 0, n.x, { t, who });
            n.x = null; n.wk = null;
          })}>Confirm wicket</button>
          <button onClick={() => update(n => { n.wk = null; })}>Cancel</button>
        </div>
      </>
    );
  }

  const byeMode = s.x === 'b' || s.x === 'lb';
  return (
    <>
      <h2>Score this ball</h2>
      <p className="lbl">
        {c.bowl[inn.bw]} to {c.bat[inn.st]}
        {s.x && <> · <b>{XN[s.x]}</b> selected, now tap the runs</>}
      </p>
      <div className="xrow">
        {(Object.keys(XN) as Extra[]).map(x => (
          <button key={x} aria-pressed={s.x === x} onClick={() => update(n => { n.x = n.x === x ? null : x; })}>{XN[x]}</button>
        ))}
      </div>
      <div className="runs">
        {[0, 1, 2, 3, 4, 6, 5].map(r => (
          <button key={r} className={r === 4 ? 'b4' : r === 6 ? 'b6' : ''} disabled={byeMode && r === 0}
            aria-label={`${r} runs`} onClick={() => update(n => { addBall(n.m, r, n.x, null); n.x = null; })}>{r}</button>
        ))}
        <button className="out" onClick={() => update(n => {
          n.wk = { t: n.x === 'wd' ? 'Stumped' : n.x ? 'Run out' : 'Bowled', who: 'st', r: 0 };
        })}>Wicket</button>
      </div>
      <div className="tools">
        <button onClick={doUndo} disabled={!inn.ev.length && k === 0}>Undo</button>
        <button onClick={() => update(n => { const ni = n.m.inn[k]; [ni.st, ni.ns] = [ni.ns, ni.st]; })}>Swap strike</button>
        <button disabled={c.cur.b.length > 0} title={c.cur.b.length ? 'Only before the first ball of an over' : undefined}
          onClick={() => update(n => { n.m.inn[k].bw = null; })}>Change bowler</button>
      </div>
    </>
  );
}
