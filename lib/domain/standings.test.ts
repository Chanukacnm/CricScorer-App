// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { a, b, Game, setup, uuid } from './__tests__/kit';
import { bringIn, endInnings, playBall, reduceOvers, retire, setBowler } from './actions';
import { inningsScores, nrrText, oversBalls, standings, type FinishedMatch, type InningsScore } from './standings';
import type { MatchResult } from './types';

const rules = { pointsWin: 2, pointsTie: 1, pointsNr: 1 };
const inn = (team: string, runs: number, balls: number): InningsScore => ({ team, runs, balls });
/** A won match. The first innings is of team x. */
const won = (winner: string, x: InningsScore, y: InningsScore): FinishedMatch =>
  ({ teamA: x.team, teamB: y.team, result: { kind: 'win', winner, text: 'won' }, innings: [x, y] });
const other = (x: string, y: string, result: MatchResult, innings: InningsScore[] = []): FinishedMatch => ({ teamA: x, teamB: y, result, innings });
const NR: MatchResult = { kind: 'no_result', reason: 'Rain' };
const nrrOf = (matches: FinishedMatch[], id = 'X') => standings(['X', 'Y', 'Z'], rules, matches).find((r) => r.teamId === id)!.nrr;
const order = (teams: string[], matches: FinishedMatch[]) => standings(teams, rules, matches).map((r) => r.teamId).join('');

describe('AC-26: net run rate, worked out by hand', () => {
  it('1: both sides bat all their overs', () => {
    // X 180 in 20 overs = 9.000. Y 160 in 20 overs = 8.000. X +1.000, Y -1.000.
    const m = [won('X', inn('X', 180, 120), inn('Y', 160, 120))];
    expect([nrrOf(m), nrrOf(m, 'Y')]).toEqual([1, -1]);
  });

  it('2: a side bowled out in 17.3 of 20 overs counts 20 overs', () => {
    // X 150 in 20 = 7.500. Y all out 120 in 17.3, counted as 20 = 6.000. X +1.500.
    // (With 17.5 overs Y would have 6.857, and X only +0.643.)
    // The balls come from oversBalls, tested below with the engine.
    expect(nrrOf([won('X', inn('X', 150, 120), inn('Y', 120, 120))])).toBe(1.5);
  });

  it('3: a chase that ends early counts only the balls faced', () => {
    // X 140 in 20 = 7.000. Y 141 in 15.3 overs = 93 balls: 141 x 6 / 93 = 9.09677. X -2.09677.
    const m = [won('Y', inn('X', 140, 120), inn('Y', 141, 93))];
    expect(nrrOf(m)).toBeCloseTo(-2.09677, 5);
    expect(nrrText(nrrOf(m))).toBe('−2.097');
    expect(nrrText(nrrOf(m, 'Y'))).toBe('+2.097');
  });

  it('4: more matches add up runs and overs, they are not averaged', () => {
    // X scored 180 in 20 and 100 in 10 = 280 in 30 = 9.33333.
    // X conceded 160 in 20 and 99 in 20 = 259 in 40 = 6.475. X +2.85833. (The average of the two would be +3.025.)
    const m = [won('X', inn('X', 180, 120), inn('Y', 160, 120)), won('X', inn('Z', 99, 120), inn('X', 100, 60))];
    expect(nrrOf(m)).toBeCloseTo(2.85833, 5);
  });

  it('5: a no result, an abandoned match and a walk-over are left out, a tie is not', () => {
    const base = won('X', inn('X', 180, 120), inn('Y', 160, 120));
    const half = [inn('X', 90, 30)];
    for (const r of [NR, { kind: 'abandoned', reason: 'Rain' }, { kind: 'walk_over', winner: 'X', reason: 'Late' }] satisfies MatchResult[])
      expect(nrrOf([base, other('X', 'Z', r, half)])).toBe(1);
    // Tie: X scored 180 + 100 in 40 = 7.000, conceded 160 + 100 in 40 = 6.500. X +0.500.
    expect(nrrOf([base, other('X', 'Z', { kind: 'tie', text: 'Match tied' }, [inn('X', 100, 120), inn('Z', 100, 120)])])).toBe(0.5);
  });

  it('there is none before a ball was faced and bowled', () => {
    expect(nrrOf([])).toBeNull();
    // Y all out for 0, then X won with a wide as its first ball: X faced no legal ball.
    expect(nrrOf([won('X', inn('Y', 0, 120), inn('X', 1, 0))])).toBeNull();
    expect([nrrText(null), nrrText(0), nrrText(-0.0001), nrrText(0.6), nrrText(-1)]).toEqual(['–', '0.000', '0.000', '+0.600', '−1.000']);
  });
});

describe('AC-26: balls that count, from the engine', () => {
  const one = (g: Game, runs: number) => g.add(playBall(g.state, { runs, extra: 'none', boundary: runs === 6 }));
  const out = (g: Game) => g.add(playBall(g.state, {
    runs: 0, extra: 'none', boundary: false, wicket: { type: 'bowled', playerOut: g.state.cfg.teams[g.inn.bat].xi[g.inn.st!].id },
  }));
  it('all out in 17.3 of 20 overs counts 120 balls, and all out on the last ball too', () => {
    const { teams } = setup({}, 5); // 5 bowlers for 20 overs
    for (const balls of [105, 120]) {
      const g = new Game(setup({ overs: 20, teams: { ...teams, A: { ...teams.A, xi: teams.A.xi.slice(0, 2) } } }));
      g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2)));
      for (let i = 1; i <= balls; i++) {
        if (i % 6 === 1) g.add(setBowler(g.state, b(1 + (Math.floor(i / 6) % 5))));
        if (i < balls) one(g, 0); else out(g);
      }
      expect([g.state.inn[0].closed, g.state.inn[0].legal, oversBalls(g.state, 0)]).toEqual([true, balls, 120]);
    }
  });

  it('a revised target counts for the first side, less 1, over the overs of the other side (AC-148)', () => {
    const g = new Game(setup({ overs: 2 }, 2));
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2))).add(setBowler(g.state, b(1)));
    out(one(g, 6));
    g.add(bringIn(g.state, b(1))).add(bringIn(g.state, b(2))).add(reduceOvers(g.state, 1, 'keep'));
    // Without a new target nothing is replaced: Alpha was all out in 2 overs.
    expect(inningsScores(g.state)[0]).toEqual({ team: uuid(2), runs: 6, balls: 12 });
    g.remove([g.events.at(-1)!]).add(reduceOvers(g.state, 1, 4)).add(setBowler(g.state, a(1)));
    out(g); // Beta is all out for 0 in the reduced over
    expect(inningsScores(g.state)).toEqual([{ team: uuid(2), runs: 3, balls: 6 }, { team: uuid(3), runs: 0, balls: 6 }]);
  });

  it('the full overs when only a retired hurt batter was left (AC-143)', () => {
    const g = new Game(setup({ overs: 2 }, 2));
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2))).add(setBowler(g.state, b(1)));
    one(g, 6).add(retire(g.state, a(2), 'hurt')).add(endInnings(g.state));
    expect([g.state.inn[0].legal, g.state.inn[0].wk, oversBalls(g.state, 0)]).toEqual([1, 0, 12]);
  });

  it('the full overs when all out, else the legal balls', () => {
    const g = new Game(setup({ overs: 2 }, 2));
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2))).add(setBowler(g.state, b(1)));
    out(one(g, 6)); // Alpha is all out after 2 of 12 balls.
    g.add(bringIn(g.state, b(1))).add(bringIn(g.state, b(2))).add(setBowler(g.state, a(1)));
    g.add(playBall(g.state, { runs: 0, extra: 'wd', boundary: false }));
    one(g, 6); // Beta wins with 7: a wide, then 1 legal ball.
    expect(g.state.result).toMatchObject({ kind: 'win', winner: uuid(3) });
    expect([oversBalls(g.state, 0), oversBalls(g.state, 1)]).toEqual([12, 1]);
  });
});

describe('AC-20, AC-27: points and order', () => {
  it('counts every kind of result and uses the points of the tournament', () => {
    const m = [
      won('X', inn('X', 100, 60), inn('Y', 90, 60)),
      other('X', 'Y', { kind: 'tie', text: 'Match tied' }, [inn('X', 50, 60), inn('Y', 50, 60)]),
      other('X', 'Y', NR), other('X', 'Y', { kind: 'abandoned', reason: 'Rain' }),
      other('X', 'Y', { kind: 'walk_over', winner: 'Y', reason: 'Late' }),
    ];
    const [x, y, z] = standings(['X', 'Y', 'Z'], { pointsWin: 5, pointsTie: 3, pointsNr: 2 }, m);
    expect(x).toMatchObject({ teamId: 'X', p: 5, w: 1, l: 1, t: 1, nr: 2, pts: 12 });
    expect(y).toMatchObject({ teamId: 'Y', p: 5, w: 1, l: 1, t: 1, nr: 2, pts: 12 });
    expect(z).toEqual({ teamId: 'Z', p: 0, w: 0, l: 0, t: 0, nr: 0, pts: 0, nrr: null, level: false });
  });

  it('points come before the net run rate, and the net run rate before head-to-head', () => {
    const big = (w: string, l: string) => won(w, inn(w, 200, 60), inn(l, 50, 60));
    const small = (w: string, l: string) => won(w, inn(w, 100, 60), inn(l, 99, 60));
    // Z has 2 small wins, Y has 1 big win.
    expect(order(['X', 'Y', 'Z'], [small('Z', 'X'), small('Z', 'X'), big('Y', 'X')])).toBe('ZYX');
    // X beat Y, but Y has the better rate and the same points.
    expect(order(['X', 'Y', 'Z'], [small('X', 'Y'), big('Y', 'Z')])).toBe('YXZ');
  });

  it('the points of the tournament change the order', () => {
    // X: 1 win, 2 losses. Y: 3 ties.
    const tie = other('Y', 'Z', { kind: 'tie', text: 'Match tied' }, [inn('Y', 50, 60), inn('Z', 50, 60)]);
    const loss = won('Z', inn('Z', 50, 60), inn('X', 49, 60)), m = [won('X', inn('X', 51, 60), inn('W', 50, 60)), loss, loss, tie, tie, tie];
    const place = (r: typeof rules) => standings(['W', 'X', 'Y', 'Z'], r, m).map((x) => x.teamId).filter((t) => t === 'X' || t === 'Y').join('');
    expect([place({ ...rules, pointsWin: 2 }), place({ ...rules, pointsWin: 4 })]).toEqual(['YX', 'XY']);
  });

  // A win and a loss by the same score: every team has the same points and net run rate.
  const same = (w: string, l: string) => won(w, inn(w, 100, 60), inn(l, 90, 60));
  it('head-to-head decides between level teams, whatever the name', () => {
    // X and Y have 1 win and 1 loss each. Y beat X. Z beat Y, and X beat W.
    const m = [same('Y', 'X'), same('X', 'W'), same('Z', 'Y')];
    expect(order(['W', 'X', 'Y', 'Z'], m)).toBe('ZYXW');
  });

  it('with three level teams only the matches between them count', () => {
    // X, Y and Z have 2 wins and 2 losses each. Between them: Z won 2, Y won 1, X won 0. V and W are not level.
    const m = [same('Z', 'X'), same('Z', 'Y'), same('Y', 'X'), same('X', 'W'), same('X', 'W'), same('Y', 'W'), same('V', 'Y'), same('V', 'Z'), same('V', 'Z')];
    expect(order(['V', 'W', 'X', 'Y', 'Z'], m)).toBe('VZYXW');
  });

  it('then the given order (by name): one win each, a tie, or never played', () => {
    expect(order(['X', 'Y'], [same('Y', 'X'), same('X', 'Y')])).toBe('XY');
    expect(order(['X', 'Y', 'Z'], [])).toBe('XYZ');
  });

  it('level is true only when nothing but the given order decides (AC-129)', () => {
    const level = (teams: string[], m: FinishedMatch[]) => standings(teams, rules, m).map((r) => r.level);
    // Z, Y, X and W: the table of the head-to-head test above. X and Y have the same points and rate, but Y beat X.
    const m = [same('Y', 'X'), same('X', 'W'), same('Z', 'Y')];
    expect(standings(['X', 'Y'], rules, m.slice(0, 0)).map((r) => r.level)).toEqual([false, true]);
    expect(standings(['W', 'X', 'Y', 'Z'], rules, m).slice(1, 3)).toMatchObject([{ teamId: 'Y', pts: 2, nrr: 0 }, { teamId: 'X', pts: 2, nrr: 0, level: false }]);
    expect(level(['X', 'Y'], [same('Y', 'X'), same('X', 'Y')])).toEqual([false, true]);
    expect(level(['X', 'Y'], [same('X', 'Y')])).toEqual([false, false]);
  });

  it('a rounding error of the computer does not decide', () => {
    // Both won by 1 run, each innings of 7 balls: exactly 6/7 for both. As computer numbers they are not equal.
    const m = [won('P', inn('P', 2, 7), inn('X', 1, 7)), won('Q', inn('Q', 3, 7), inn('Y', 2, 7))];
    const nrr = standings(['P', 'Q', 'X', 'Y'], rules, m).slice(0, 2).map((r) => r.nrr);
    expect(nrr[0]).not.toBe(nrr[1]);
    expect(order(['P', 'Q', 'X', 'Y'], m).slice(0, 2)).toBe('PQ');
    expect(order(['Q', 'P', 'X', 'Y'], m).slice(0, 2)).toBe('QP');
  });

  it('refuses a match of another team, a wrong winner and a missing innings', () => {
    const go = (m: FinishedMatch) => () => standings(['X', 'Y'], rules, [m]);
    expect(go(same('X', 'Q'))).toThrow('Team Q is not in the tournament');
    expect(go(won('Q', inn('X', 1, 6), inn('Y', 0, 6)))).toThrow('Winner Q');
    expect(go({ ...same('X', 'Y'), innings: [inn('X', 1, 6)] })).toThrow('2 innings');
  });
});
