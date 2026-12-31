// The points table of a league. Pure.
import { target, type State } from './engine';
import type { MatchResult, Tournament } from './types';

/** One innings for the net run rate. `balls` is from oversBalls(). */
export interface InningsScore { team: string; runs: number; balls: number }
export interface FinishedMatch { teamA: string; teamB: string; result: MatchResult; innings: InningsScore[] }
export type PointsRules = Pick<Tournament, 'pointsWin' | 'pointsTie' | 'pointsNr'>;
/** `nrr` is null while the team has no overs to divide by. `level`: only the order of the ids puts it below the row before. */
export interface Standing { teamId: string; p: number; w: number; l: number; t: number; nr: number; pts: number; nrr: number | null; level: boolean }

/** Balls of innings k that count for the net run rate: a side with no batter left counts its full overs. */
export function oversBalls(s: State, k: number): number {
  const inn = s.inn[k];
  return inn.allOut ? inn.overs * 6 : inn.legal;
}

/**
 * What the points table needs from the balls of a match. When the 2nd innings had fewer overs, the first side counts the
 * target less 1 over those overs, as in the ICC playing conditions, also when the scorer kept the target. A super over does not count.
 */
export const inningsScores = (s: State): InningsScore[] => s.inn.filter((inn) => !inn.so).map((inn, k) => ({
  team: s.cfg.teams[inn.bat].id,
  ...(k === 0 && s.inn[1]?.overs < inn.overs ? { runs: target(s, 1) - 1, balls: s.inn[1].overs * 6 } : { runs: inn.tot, balls: oversBalls(s, k) }),
}));

const winnerOf = (r: MatchResult) => ('winner' in r ? r.winner : null);
/** The order by net run rate. Rounded, so that a rounding error of the computer cannot decide a place. */
const nrrKey = (x: Standing) => Math.round((x.nrr ?? 0) * 1e9);

/** The table in order: points, net run rate, wins between the teams that are level, then the order of `teamIds`. */
export function standings(teamIds: string[], rules: PointsRules, matches: FinishedMatch[]): Standing[] {
  const sums = new Map(teamIds.map((id) => [id, { p: 0, w: 0, l: 0, t: 0, nr: 0, runs: 0, faced: 0, given: 0, bowled: 0 }]));
  const of = (id: string) => {
    const sum = sums.get(id);
    if (!sum) throw new Error(`Team ${id} is not in the tournament`);
    return sum;
  };
  for (const { teamA, teamB, result, innings } of matches) {
    const winner = winnerOf(result);
    if (winner !== null && winner !== teamA && winner !== teamB) throw new Error(`Winner ${winner} did not play the match`);
    for (const id of [teamA, teamB]) {
      const sum = of(id);
      sum.p++;
      if (result.kind === 'tie') sum.t++;
      else if (winner === null) sum.nr++;
      else if (winner === id) sum.w++;
      else sum.l++;
    }
    if (result.kind !== 'win' && result.kind !== 'tie') continue;
    if (innings.length !== 2) throw new Error(`A finished match needs 2 innings, not ${innings.length}`);
    for (const { team, runs, balls } of innings) {
      const bat = of(team), bowl = of(team === teamA ? teamB : teamA);
      bat.runs += runs; bat.faced += balls;
      bowl.given += runs; bowl.bowled += balls;
    }
  }

  const rows = [...sums].map(([teamId, { p, w, l, t, nr, ...n }]): Standing => ({
    teamId, p, w, l, t, nr,
    pts: w * rules.pointsWin + t * rules.pointsTie + nr * rules.pointsNr,
    nrr: n.faced && n.bowled ? (n.runs * 6) / n.faced - (n.given * 6) / n.bowled : null, level: false,
  }));
  const level = (a: Standing, b: Standing) => a.pts === b.pts && nrrKey(a) === nrrKey(b);
  const headToHead = new Map(rows.map((x) => {
    const rivals = rows.filter((y) => level(x, y)).map((y) => y.teamId);
    return [x.teamId, matches.filter((m) => winnerOf(m.result) === x.teamId && rivals.includes(m.teamA) && rivals.includes(m.teamB)).length];
  }));
  const order = (a: Standing, b: Standing) => b.pts - a.pts || nrrKey(b) - nrrKey(a) || headToHead.get(b.teamId)! - headToHead.get(a.teamId)!;
  return rows.sort(order).map((r, i) => ({ ...r, level: i > 0 && order(rows[i - 1], r) === 0 }));
}

/** With a sign and 3 decimals, or a dash when there is none yet. */
export function nrrText(nrr: number | null): string {
  if (nrr === null) return '–';
  const text = Math.abs(nrr).toFixed(3);
  return text === '0.000' ? text : `${nrr < 0 ? '−' : '+'}${text}`;
}
