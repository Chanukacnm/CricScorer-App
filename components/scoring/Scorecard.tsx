import { allExtras, calc, dismissal, inningsName, ovs, rate, reducedText, resultText, tossText, type State } from '@/lib/domain/engine';

const BAT_COLS = ['Batter', 'Dismissal', 'R', 'B', '4s', '6s', 'SR'];

export default function Scorecard({ m, onCopy, copyMsg }: { m: State; onCopy: () => void; copyMsg: string }) {
  const T = m.cfg.teams;
  return (
    <section>
      {m.result && <p className="result">{resultText(m.result)}</p>}
      {m.cfg.toss && <p className="note">{tossText(m.cfg)}</p>}
      <div className="row" style={{ marginBottom: 18 }}>
        <button className="btn" onClick={onCopy}>Copy scorecard as text</button>
        <span className="note" role="status">{copyMsg}</span>
      </div>
      {m.inn.map((inn, k) => {
        const c = calc(m, k), ex = c.ext, reduced = reducedText(m, k);
        const dnb = c.B.filter(b => !b.in).map(b => b.n);
        const bowlers = c.W.filter(w => w.bl || w.r);
        return (
          <div className="inn" key={k}>
            <div className="innhd">
              <h2>{T[inn.bat].name}{inn.so > 0 && ` · ${inningsName(m, k)}`}</h2>
              <span className="num">{c.tot}/{c.wk} <span className="note">({ovs(c.legal)} ov)</span></span>
            </div>
            {reduced && <p className="note">{reduced}</p>}
            <div className="scroll">
              <table className="stack">
                <thead><tr>{BAT_COLS.map(h => <th key={h} className={h === 'Dismissal' ? 'd' : ''}>{h}</th>)}</tr></thead>
                <tbody>
                  {c.order.map(i => {
                    const b = c.B[i];
                    const cells = [b.n, dismissal(b.out, b.hurt), b.r, b.b, b.f, b.s, b.b ? ((b.r * 100) / b.b).toFixed(1) : '–'];
                    return (
                      <tr key={i}>
                        {cells.map((v, j) => (
                          <td key={j} data-l={BAT_COLS[j]} className={j === 0 || j === 2 ? 'n' : j === 1 ? 'd' : ''}>{v}</td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="ext"><span>Extras</span><span>{allExtras(c)} (wd {ex.wd}, nb {ex.nb}, b {ex.b}, lb {ex.lb}{c.pen > 0 && `, penalty ${c.pen}`})</span></div>
            <div className="tot"><span>Total</span><span>{c.tot}/{c.wk} · {ovs(c.legal)} ov · RR {rate(c.tot, c.legal)}</span></div>
            {!inn.so && dnb.length > 0 && <p className="dnb">Did not bat: {dnb.join(', ')}</p>}
            {c.fow.length > 0 && (
              <p className="fow"><b>Fall of wickets:</b> {c.fow.map(f => `${f.tot}/${f.wk} (${f.n}, ${f.ov})`).join(' · ')}</p>
            )}
            <div className="scroll">
              <table>
                <thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
                <tbody>
                  {bowlers.length ? bowlers.map(w => (
                    <tr key={w.id}><td className="n">{w.n}</td><td>{ovs(w.bl)}</td><td>{w.m}</td><td>{w.r}</td><td className="n">{w.w}</td><td>{rate(w.r, w.bl)}</td></tr>
                  )) : <tr><td colSpan={6} className="d">No overs bowled</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </section>
  );
}
