import { calc, inningsName, type State } from '@/lib/domain/engine';
import Chip from './Chip';

export default function OversView({ m }: { m: State }) {
  const T = m.cfg.teams;
  return (
    <section>
      {m.inn.map((inn, k) => {
        const c = calc(m, k);
        const all = c.cur.b.length ? [...c.overs, c.cur] : c.overs;
        const max = Math.max(12, ...all.map(o => o.r));
        const cols = Array.from({ length: inn.overs }, (_, i) => all[i]);
        return (
          <div className="inn" key={k}>
            <div className="innhd">
              <h2>{T[inn.bat].name}{inn.so > 0 && ` · ${inningsName(m, k)}`} · runs per over</h2>
              <span className="num">{c.tot}/{c.wk}</span>
            </div>
            <div className={`man ${k % 2 ? 'b' : ''}`} role="img" aria-label={`Runs per over for ${T[inn.bat].name}${inn.so ? `, ${inningsName(m, k)}` : ''}`}>
              {cols.map((o, i) => (
                <div className="col" key={i}>
                  {o && (
                    <>
                      <div className="bar" style={{ height: `${Math.max(2, (o.r / max) * 100)}%` }}><span>{o.r}</span></div>
                      <div className="w">{Array.from({ length: o.w }, (_, j) => <i key={j} />)}</div>
                    </>
                  )}
                </div>
              ))}
            </div>
            <div className="axis">{cols.map((_, i) => <span key={i}>{i + 1}</span>)}</div>
            {c.pen > 0 && <p className="note">{c.pen} penalty runs are in the total, but in no over.</p>}
            <div className="olist">
              {all.length ? all.map((o, i) => ({ o, i })).reverse().map(({ o, i }) => (
                <div className="orow" key={i}>
                  <span className="num">Over {i + 1}<small>{o.bw != null ? c.W[o.bw].n : ''}</small></span>
                  <div className="chips">{o.b.map((e, j) => <Chip key={j} e={e} />)}</div>
                  <span className="num" style={{ textAlign: 'right' }}>{o.r}</span>
                  {c.log.map((l, j) => l.e.note && o.b.includes(l.e) && <small key={j}>{l.ball} {l.e.note}</small>)}
                </div>
              )) : <p className="note">No overs yet.</p>}
            </div>
          </div>
        );
      })}
    </section>
  );
}
