import { calc, inningsName, ovs, pl, rate, reducedText, resultText, target, type State } from '@/lib/domain/engine';

export default function Board({ m }: { m: State }) {
  const T = m.cfg.teams, k = m.inn.length - 1, inn = m.inn[k], c = calc(m, k);
  const maxBalls = inn.overs * 6, reduced = reducedText(m, k);
  const chasing = k % 2 === 1 && !m.result;
  const need = chasing ? target(m) - c.tot : 0, left = maxBalls - c.legal;
  const first = k % 2 ? calc(m, k - 1) : null;

  return (
    <div className="board">
      <div>
        <div className="team">{T[inn.bat].name} · {inningsName(m, k)}</div>
        <div className="score">{c.tot}/{c.wk}<small>{ovs(c.legal)} of {inn.overs} ov</small></div>
        {reduced && <div className="team">{reduced}</div>}
        {inn.so > 0 && <div className="team">Match: {m.inn.slice(0, 2).map(i => `${T[i.bat].name} ${i.tot}/${i.wk}`).join(', ')}</div>}
      </div>
      <div className="rates">
        <span className="pill">CRR<b>{rate(c.tot, c.legal)}</b></span>
        {chasing && <span className="pill">RRR<b>{rate(need, left)}</b></span>}
        {first
          ? <span className="pill">{T[inn.bowl].name}<b>{first.tot}/{first.wk}</b></span>
          : !m.result && !inn.so && <span className="pill">Projected<b>{c.legal ? Math.round((c.tot / c.legal) * maxBalls) : 0}</b></span>}
      </div>
      {inn.owe > 0 && !m.result && <div className="chase">{T[inn.bowl].name} will start with {inn.owe} penalty runs</div>}
      {m.result && <div className="chase done">{resultText(m.result)}</div>}
      {chasing && <div className="chase">Need {pl(need, 'run')} from {pl(left, 'ball')} · target {target(m)}</div>}
    </div>
  );
}
