import { calc, desc, extrasTotal, ovs, rate, WICKET_NAMES, type State } from '@/lib/domain/engine';
import Chip from './Chip';

export default function Side({ m }: { m: State }) {
  const k = m.inn.length - 1, inn = m.inn[k], c = calc(m, k);
  const batting = [inn.st, inn.ns].filter((i): i is number => i != null);
  const bw = inn.bw ?? (c.cur.b.length ? c.cur.bw : c.overs.at(-1)?.bw ?? null);
  const w = bw != null ? c.W[bw] : null;
  const over = c.cur.b.length ? c.cur : c.overs.at(-1);
  const feed = c.log.slice(-12).reverse();
  const lastW = c.fow.at(-1);

  return (
    <div className="side">
      <div className="card">
        <table>
          <thead><tr><th>Batting</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
          <tbody>
            {batting.length ? batting.map(i => {
              const b = c.B[i];
              return (
                <tr key={i}>
                  <td className={`n ${i === inn.st ? 'strike' : ''}`}>{b.n}</td>
                  <td className="n">{b.r}</td><td>{b.b}</td><td>{b.f}</td><td>{b.s}</td>
                  <td>{b.b ? ((b.r * 100) / b.b).toFixed(0) : '–'}</td>
                </tr>
              );
            }) : <tr><td colSpan={6} className="d">Waiting for batters</td></tr>}
          </tbody>
        </table>
        <table className="mt">
          <thead><tr><th>Bowling</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
          <tbody>
            {w ? (
              <tr><td className="n">{w.n}</td><td>{ovs(w.bl)}</td><td>{w.m}</td><td>{w.r}</td><td className="n">{w.w}</td><td>{rate(w.r, w.bl)}</td></tr>
            ) : <tr><td colSpan={6} className="d">No bowler yet</td></tr>}
          </tbody>
        </table>
        <div className="part">
          <span>Partnership <b>{c.pr}</b> ({c.prb})</span>
          <span>Extras <b>{extrasTotal(c.ext)}</b></span>
          {lastW && <span>Last wkt {lastW.n} {lastW.tot}/{lastW.wk}</span>}
        </div>
      </div>
      <div className="card">
        <p className="lbl">
          {c.cur.b.length ? `This over · ${c.cur.r} so far` : over ? `Last over · ${over.r} runs` : 'This over'}
        </p>
        <div className="chips">
          {over ? over.b.map((e, i) => <Chip key={i} e={e} />) : <span className="note">No balls bowled yet</span>}
        </div>
      </div>
      <div className="card">
        <h3>Ball by ball</h3>
        <ul className="feed">
          {feed.length ? feed.map((l, i) => (
            <li key={`${l.ball}-${i}`}>
              <span className="ov">{l.ball}</span>
              <span>
                {l.bwn} to {l.btn}, {l.e.free && 'free hit, '}
                <span className={l.e.w ? 'wk' : l.e.boundary && !l.e.x ? 'hot' : ''}>
                  {l.e.w ? `OUT! ${l.outn} ${WICKET_NAMES[l.e.w.t].toLowerCase()}` : desc(l.e)}
                </span>
                {l.e.note && <small>{l.e.note}</small>}
              </span>
            </li>
          )) : <li><span /><span className="note">Commentary appears here as you score.</span></li>}
        </ul>
      </div>
    </div>
  );
}
