// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { a, b, Game, MATCH, rows, setup, uuid } from './__tests__/kit';
import { bowlerBlocked, bringIn, endInnings, penalty, playBall, quota, reduceOvers, retire, startSuperOver, stopMatch, setBowler, undoEvents, type BallInput } from './actions';
import { allExtras, battingFirst, cardText, tossText, calc, chipLabel, desc, dismissal, inningsName, MatchDataError, reducedText, replay, resultText, target, type Setup } from './engine';
import type { BallPayload, EventDraft, MatchEvent, Wicket } from './types';

const start = (over: Partial<Setup> = {}) => {
  const g = new Game(setup(over));
  return g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2))).add(setBowler(g.state, b(1)));
};
const ball = (runs: number, extra: BallInput['extra'] = 'none', wicket?: Wicket, boundary = (extra === 'none' || extra === 'nb') && (runs === 4 || runs === 6)): BallInput =>
  ({ runs, extra, boundary, wicket });
const play = (g: Game, ...balls: BallInput[]) => { balls.forEach((x) => g.add(playBall(g.state, x))); return g; };

// The tests of the old engine (scoring.test.ts), with player ids.
describe('scoring rules kept from version 1 (AC-11)', () => {
  it('rotates strike on odd runs and at the end of an over', () => {
    const g = play(start(), ball(1));
    expect(g.inn.st).toBe(1);
    play(g, ...Array.from({ length: 5 }, () => ball(0)));
    expect(g.inn.st).toBe(0);
    expect(g.inn.bw).toBeNull();
    expect(calc(g.state, 0).legal).toBe(6);
  });

  it('counts wides and no balls as extras without using a legal ball', () => {
    const c = calc(play(start(), ball(0, 'wd'), ball(4, 'nb')).state, 0);
    expect([c.tot, c.legal]).toEqual([6, 0]);
    expect(c.ext).toEqual({ wd: 1, nb: 1, b: 0, lb: 0 });
    expect([c.B[0].r, c.B[0].f, c.W[0].r]).toEqual([4, 1, 6]);
  });

  it('does not charge byes to the bowler', () => {
    const c = calc(play(start(), ball(2, 'lb')).state, 0);
    expect([c.tot, c.W[0].r, c.B[0].b]).toEqual([2, 0, 1]);
  });

  it('records a wicket and asks for the next batter', () => {
    const g = play(start(), ball(0, 'none', { type: 'bowled', playerOut: a(1) }));
    const c = calc(g.state, 0);
    expect([c.wk, c.W[0].w, g.inn.st, c.B[0].out?.t]).toEqual([1, 1, null, 'bowled']);
  });

  it('does not credit run outs to the bowler', () => {
    const c = calc(play(start(), ball(1, 'none', { type: 'run_out', playerOut: a(2) })).state, 0);
    expect([c.W[0].w, c.tot]).toEqual([0, 1]);
  });

  it('ends the first innings when all out and starts the second', () => {
    const g = start({ overs: 5 });
    for (let i = 0; i < 3; i++) {
      play(g, ball(0, 'none', { type: 'caught', playerOut: g.cfg.teams.A.xi[g.inn.st!].id }));
      if (i < 2) g.add(bringIn(g.state, a(i + 3)));
    }
    expect(g.state.inn.map((x) => [x.bat, x.closed])).toEqual([['A', true], ['B', false]]);
  });

  const chase = (first: number) => {
    const g = play(start({ overs: 1 }), ball(first), ...Array.from({ length: 5 }, () => ball(0)));
    return g.add(bringIn(g.state, b(1))).add(bringIn(g.state, b(2))).add(setBowler(g.state, a(1)));
  };
  it('declares the chasing side the winner when the target is passed', () => {
    const g = play(chase(4), ball(6));
    expect(g.state.result).toEqual({ kind: 'win', winner: uuid(3), text: 'Beta won by 3 wickets' });
    expect(() => playBall(g.state, ball(1))).toThrow(/over/);
  });
  it('ends the match when the target is reached on a wide or a no ball', () => {
    expect(play(chase(0), ball(0, 'wd')).state.result?.kind).toBe('win');
    expect(play(chase(0), ball(0, 'nb')).state.result?.kind).toBe('win');
  });
  it('gives a tie and a win by runs', () => {
    const dots = Array.from({ length: 5 }, () => ball(0));
    expect(play(chase(4), ball(4), ...dots).state.result).toEqual({ kind: 'tie', text: 'Match tied' });
    expect(play(chase(4), ball(3), ...dots).state.result).toEqual({ kind: 'win', winner: uuid(2), text: 'Alpha won by 1 run' });
  });

  it('refuses a ball before the bowler is chosen', () => {
    const g = new Game(setup());
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2)));
    expect(() => playBall(g.state, ball(1))).toThrow(/bowler/);
  });
});

describe('fielders and dismissal text (AC-12)', () => {
  const text = (w: Omit<Wicket, 'playerOut'>, keeper: string | null = null) => {
    const base = setup();
    const g = start({ teams: { ...base.teams, B: { ...base.teams.B, keeper } } });
    return dismissal(calc(play(g, ball(0, 'none', { ...w, playerOut: a(1) })).state, 0).B[0].out);
  };
  it('names the fielder', () => {
    expect(text({ type: 'caught', fielder: b(3) })).toBe('c b3 b b1');
    expect(text({ type: 'run_out', fielder: b(3) })).toBe('run out (b3)');
    expect(text({ type: 'stumped', fielder: b(2) }, b(2))).toBe('st †b2 b b1');
    expect(text({ type: 'caught_and_bowled' })).toBe('c & b b1');
  });
  it('never guesses a fielder, also not the stored keeper (AC-74)', () => {
    expect(text({ type: 'stumped' }, b(2))).toBe('st b b1');
    expect(text({ type: 'stumped', fielder: b(3) }, b(2))).toBe('st b3 b b1');
    expect(text({ type: 'caught' }, b(2))).toBe('ct b b1');
    expect(text({ type: 'run_out' }, b(2))).toBe('run out');
  });
  it('keeps the version 1 text when no fielder is stored', () => {
    expect(text({ type: 'caught' })).toBe('ct b b1');
    expect(text({ type: 'stumped' })).toBe('st b b1');
    expect(text({ type: 'run_out' })).toBe('run out');
    expect(dismissal(null)).toBe('not out');
  });
});

describe('run outs on extras (AC-13)', () => {
  it('counts the wide and the completed run, and the non-striker can be out', () => {
    const g = play(start(), ball(1, 'wd', { type: 'run_out', playerOut: a(2), fielder: b(4) }));
    const c = calc(g.state, 0);
    expect([c.tot, c.ext.wd, c.wk, c.legal, c.B[1].out?.t, c.W[0].w]).toEqual([2, 2, 1, 0, 'run_out', 0]);
    // They crossed once: a1 is now at the non-striker's end, and the new batter comes to the striker's end.
    expect([g.inn.st, g.inn.ns]).toEqual([null, 0]);
  });
  it('ends the innings on a no ball run out in the middle of an over', () => {
    const g = start();
    play(g, ball(0, 'none', { type: 'bowled', playerOut: a(1) })).add(bringIn(g.state, a(3)));
    play(g, ball(0, 'none', { type: 'bowled', playerOut: a(3) })).add(bringIn(g.state, a(4)));
    play(g, ball(0, 'nb', { type: 'run_out', playerOut: a(2) }));
    expect([g.state.inn[0].closed, g.state.inn[0].legal, g.state.inn[0].tot]).toEqual([true, 2, 1]);
  });
});

it('a 4 or 6 without the boundary flag adds runs but no four or six (AC-16)', () => {
  const c = calc(play(start(), ball(4, 'none', undefined, false), ball(6, 'none', undefined, false), ball(4)).state, 0);
  expect([c.B[0].r, c.B[0].f, c.B[0].s]).toEqual([14, 1, 0]);
  expect(c.log.map((l) => [desc(l.e), chipLabel(l.e).c])).toEqual([['4 runs', ''], ['6 runs', ''], ['FOUR', 'c4']]);
});

it('a free hit follows a no ball, and stays until a legal ball (AC-17)', () => {
  const g = play(start(), ball(0));
  const free: boolean[] = [];
  for (const x of ['nb', 'wd', 'nb', 'lb', 'none', 'nb'] as const) { free.push(g.inn.free); play(g, ball(1, x)); }
  expect(free).toEqual([false, true, true, true, false, false]);
  expect(g.inn.ev.map((e) => e.free)).toEqual([false, ...free]);
  expect(g.inn.free).toBe(true);
  g.remove(undoEvents(g.events)); // the no ball
  expect(g.inn.free).toBe(false);
  // A no ball that ends the innings gives no free hit to the next one.
  const last = new Game(setup({}, 2));
  last.add(bringIn(last.state, a(1))).add(bringIn(last.state, a(2))).add(setBowler(last.state, b(1)));
  play(last, ball(0, 'nb', { type: 'run_out', playerOut: a(1) }));
  expect(last.state.inn.map((i) => i.free)).toEqual([true, false]);
});

describe('retired batters (AC-14, AC-76)', () => {
  const card = (g: Game, k = 0) => { const c = calc(g.state, k); return c.order.map((i) => `${c.B[i].n} ${dismissal(c.B[i].out, c.B[i].hurt)} ${c.B[i].r}`); };
  const same = (g: Game) => g.state.inn.forEach((i, k) => { const c = calc(g.state, k); expect([c.tot, c.wk, c.legal]).toEqual([i.tot, i.wk, i.legal]); });

  it('retired hurt is no wicket, and the batter can come back', () => {
    const g = play(start(), ball(2));
    g.add(retire(g.state, a(1), 'hurt'));
    expect([g.inn.st, g.inn.ns, g.inn.wk, calc(g.state, 0).pr]).toEqual([null, 1, 0, 0]);
    g.add(bringIn(g.state, a(3)));
    expect(card(g)).toEqual(['a1 retired hurt 2', 'a2 not out 0', 'a3 not out 0']);
    expect(() => bringIn(g.state, a(1))).toThrow('Both batters are already in.');
    play(g, ball(0, 'none', { type: 'bowled', playerOut: a(3) }));
    expect(() => bringIn(g.state, a(2))).toThrow('already batted');
    g.add(bringIn(g.state, a(1)));
    play(g, ball(2));
    expect(card(g)).toEqual(['a1 not out 4', 'a2 not out 0', 'a3 b b1 0']);
    expect(cardText(g.state)).toContain('a1 not out 4 (2)');
    same(g);
  });

  it('retired out is a wicket for nobody, and the batter cannot come back', () => {
    const g = play(start(), ball(1), ball(0, 'nb'));
    g.add(retire(g.state, a(1), 'out')); // the non-striker
    expect([g.inn.st, g.inn.ns, g.inn.wk, g.inn.free, g.inn.legal]).toEqual([1, null, 1, true, 1]);
    expect(() => bringIn(g.state, a(1))).toThrow('already batted');
    const c = calc(g.state, 0);
    expect([card(g)[0], c.W[0].w, c.fow]).toEqual(['a1 retired out 1', 0, [{ wk: 1, tot: 2, n: 'a1', ov: '0.1' }]]);
    g.remove(undoEvents(g.events));
    expect([g.inn.ns, g.inn.wk]).toEqual([0, 0]);
    same(g);
  });

  it('keeps the batting order when a batter retires before the first ball', () => {
    const g = start();
    g.add(retire(g.state, a(2), 'hurt')).add(bringIn(g.state, a(3)));
    expect(card(g)).toEqual(['a1 not out 0', 'a2 retired hurt 0', 'a3 not out 0']);
  });

  it('refuses what cannot be', () => {
    const g = start();
    expect(() => retire(g.state, a(3), 'hurt')).toThrow('Only a batter who is in can retire.');
    expect(() => endInnings(g.state)).toThrow('Another batter can still come in.');
    g.add(retire(g.state, a(1), 'hurt'));
    expect(() => retire(g.state, a(2), 'hurt')).toThrow('Choose both batters first.');
    expect(() => endInnings(g.state)).toThrow('Another batter can still come in.');
  });

  it('the last pair: a hurt batter comes back, or the scorer ends the innings', () => {
    const g = new Game(setup({}, 3));
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2))).add(setBowler(g.state, b(1)));
    g.add(retire(g.state, a(1), 'out')).add(bringIn(g.state, a(3))).add(retire(g.state, a(3), 'hurt'));
    expect([g.state.inn.length, g.inn.closed]).toEqual([1, false]);
    const back = new Game(g.cfg).add(g.events.map(({ innings, kind, payload }) => ({ innings, kind, payload }) as EventDraft));
    back.add(bringIn(back.state, a(3)));
    expect([back.inn.st, back.inn.away]).toEqual([2, []]);
    g.add(endInnings(g.state));
    expect(g.state.inn.map((i) => [i.closed, i.allOut, i.wk])).toEqual([[true, true, 1], [false, false, 0]]);
    g.remove(undoEvents(g.events));
    expect(g.state.inn).toHaveLength(1);
  });

  it('the innings ends by itself when nobody at all is left', () => {
    const g = new Game(setup({}, 3));
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2))).add(setBowler(g.state, b(1)));
    g.add(retire(g.state, a(1), 'out')).add(bringIn(g.state, a(3))).add(retire(g.state, a(2), 'out'));
    expect(g.state.inn.map((i) => [i.closed, i.allOut])).toEqual([[true, true], [false, false]]);
  });

  it('gives the result when the chase ends with End innings', () => {
    const g = new Game(setup({ overs: 1 }, 2));
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2))).add(setBowler(g.state, b(1)));
    play(g, ball(2), ball(0, 'none', { type: 'bowled', playerOut: a(1) }));
    g.add(bringIn(g.state, b(1))).add(bringIn(g.state, b(2))).add(setBowler(g.state, a(1)));
    play(g, ball(1)).add(retire(g.state, b(2), 'hurt')).add(endInnings(g.state));
    expect(g.state.result).toMatchObject({ kind: 'win', text: 'Alpha won by 1 run' });
    expect(card(g, 1)).toEqual(['b1 not out 1', 'b2 retired hurt 0']);
  });
});

describe('penalty runs (AC-15, AC-77)', () => {
  const second = (g: Game) => g.add(bringIn(g.state, b(1))).add(bringIn(g.state, b(2))).add(setBowler(g.state, a(1)));
  const dots = Array.from({ length: 6 }, () => ball(0));

  it('add 5 to the batting side, and to no ball, over, bowler or partnership', () => {
    const g = play(start(), ball(1), ball(0, 'nb'));
    g.add(penalty(g.state, 'batting'));
    play(g, ball(0, 'none', { type: 'run_out', playerOut: a(1) }));
    const c = calc(g.state, 0);
    expect([c.tot, g.inn.tot, c.pen, allExtras(c), c.legal, c.cur.r, c.W[0].r]).toEqual([7, 7, 5, 6, 2, 2, 2]);
    expect(c.fow[0].tot).toBe(7);
    expect(g.inn.ev[2].free).toBe(true);
    expect(cardText(g.state)).toContain('Extras 6');
  });

  it('for the bowling side start its next innings', () => {
    const g = start({ overs: 1 });
    g.add(penalty(g.state, 'bowling')).add(penalty(g.state, 'bowling'));
    expect([g.inn.tot, g.inn.owe]).toEqual([0, 10]);
    play(g, ball(6), ball(6), ...dots.slice(2));
    expect(g.state.inn.map((i, k) => [i.tot, calc(g.state, k).tot, calc(g.state, k).pen])).toEqual([[12, 12, 0], [10, 10, 10]]);
    expect(play(second(g), ball(3)).state.result).toMatchObject({ kind: 'win', text: 'Beta won by 3 wickets' });
  });

  it('for the side that has batted raise the target', () => {
    const g = second(play(start({ overs: 1 }), ...dots));
    g.add(penalty(g.state, 'bowling'));
    expect([g.state.inn[0].tot, calc(g.state, 0).tot, g.state.result]).toEqual([5, 5, null]);
    expect(play(g, ball(4)).state.result).toBeNull();
    g.add(penalty(g.state, 'batting'));
    expect(g.state.result).toMatchObject({ kind: 'win', text: 'Beta won by 3 wickets' });
    expect(() => penalty(g.state, 'batting')).toThrow(/over/);
    g.remove(undoEvents(g.events));
    expect([g.state.result, g.inn.tot]).toEqual([null, 4]);
  });

  it('that only level the scores do not end the match', () => {
    const g = start({ overs: 1 });
    play(g.add(penalty(g.state, 'bowling')), ball(5), ...dots.slice(1));
    expect([g.state.result, g.inn.tot, g.state.inn[0].tot]).toEqual([null, 5, 5]);
  });

  it('end the match when the runs that wait already pass the target', () => {
    const g = start({ overs: 1 });
    play(g.add(penalty(g.state, 'bowling')), ...dots);
    expect(g.state.result).toMatchObject({ kind: 'win', text: 'Beta won by 3 wickets' });
    expect(calc(g.state, 1).tot).toBe(5);
  });
});

describe('fewer overs (AC-18, AC-78, AC-79, AC-92)', () => {
  const overs = (g: Game, n: number, bowlers: string[], runs = 0) => {
    for (let i = 0; i < n; i++) {
      if (g.inn.bw === null) g.add(setBowler(g.state, bowlers[i % bowlers.length]));
      play(g, ...Array.from({ length: 6 }, () => ball(runs)));
    }
    return g;
  };
  /** Alpha made 72 in 6 overs, Beta is ready to bat. */
  const second = (size = 4) => {
    const g = new Game(setup({ overs: 6 }, size));
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2)));
    overs(g, 6, [b(1), b(2), b(3)], 2);
    return g.add(bringIn(g.state, b(1))).add(bringIn(g.state, b(2)));
  };

  it('in the 1st innings count for both innings, with the quota and the end of the innings', () => {
    const g = new Game(setup({ overs: 12 }));
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2)));
    overs(g, 1, [b(1)]);
    expect([quota(g.state), bowlerBlocked(g.state, b(1))]).toEqual([3, 'bowled last']);
    g.add(setBowler(g.state, b(2)));
    play(g, ball(0));
    expect(() => reduceOvers(g.state, 1)).toThrow('2 overs of this innings started already');
    for (const n of [12, 0, 1.5, NaN]) expect(() => reduceOvers(g.state, n)).toThrow('less than 12');
    expect(() => reduceOvers(g.state, 3, 50)).toThrow('only for the 2nd innings');
    g.add(reduceOvers(g.state, 3));
    expect([g.inn.overs, quota(g.state), reducedText(g.state, 0)]).toEqual([3, 1, 'Reduced to 3 overs']);
    play(g, ...Array.from({ length: 5 }, () => ball(0)));
    expect(bowlerBlocked(g.state, b(1))).toBe('quota done');
    overs(g, 1, [b(3)]);
    expect(g.state.inn.map((i) => [i.overs, i.closed])).toEqual([[3, true], [3, false]]);
    expect(cardText(g.state)).toContain('Reduced to 3 overs');
  });

  it('a bowler who is chosen and over the new quota is chosen again, but an over that started goes on', () => {
    const g = new Game(setup({ overs: 10 }));
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2)));
    overs(g, 2, [b(1), b(2)]);
    g.add(setBowler(g.state, b(1)));
    const cut = (x: Game) => { const y = new Game(g.cfg).add(drafts(x)); return y.add(reduceOvers(y.state, 5)); };
    expect(cut(g).inn.bw).toBeNull();
    expect(new Game(g.cfg).add(drafts(g)).add(reduceOvers(g.state, 9)).inn.bw).toBe(0); // the quota is still 2
    for (const x of ['wd', 'none'] as const) {
      const on = new Game(g.cfg).add(drafts(g));
      expect(cut(play(on, ball(0, x))).inn.bw).toBe(0);
    }
  });

  it('equal to the overs that are over end the innings, and a wide starts the next over', () => {
    const g = new Game(setup({ overs: 4 }));
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2)));
    overs(g, 2, [b(1), b(2)]);
    expect(new Game(g.cfg).add(drafts(g)).add(reduceOvers(g.state, 2)).state.inn.map((i) => i.closed)).toEqual([true, false]);
    g.add(setBowler(g.state, b(3)));
    play(g, ball(0, 'wd'));
    expect(() => reduceOvers(g.state, 2)).toThrow('3 overs of this innings started already');
  });
  const drafts = (g: Game) => g.events.filter((e) => e.deletedAt === null).map(({ innings, kind, payload }) => ({ innings, kind, payload }) as EventDraft);

  it('in the 2nd innings need a target, and the revised one decides', () => {
    const g = second();
    expect(() => reduceOvers(g.state, 3)).toThrow('Choose "Keep target" or type a new one.');
    for (const t of [0, 1000, 2.5, NaN]) expect(() => reduceOvers(g.state, 3, t)).toThrow('from 1 to 999');
    g.add(reduceOvers(g.state, 3, 'keep'));
    expect([target(g.state), g.inn.overs, g.state.inn[0].overs, reducedText(g.state, 1)]).toEqual([73, 3, 6, 'Reduced to 3 overs']);
    g.add(reduceOvers(g.state, 2, 14));
    expect([target(g.state), reducedText(g.state, 0), reducedText(g.state, 1)]).toEqual([14, null, 'Target revised to 14 from 2 overs']);
    g.remove(undoEvents(g.events));
    expect([target(g.state), g.inn.overs]).toEqual([73, 3]);
    g.add(reduceOvers(g.state, 2, 14)).add(setBowler(g.state, a(1)));
    // 12 after 1 over: 14 wins by wickets, 13 is a tie, less loses by the runs short of the tie.
    play(g, ...Array.from({ length: 6 }, () => ball(2)));
    const end = (...runs: number[]) => {
      const x = new Game(g.cfg).add(drafts(g));
      x.add(setBowler(x.state, a(2)));
      return play(x, ...runs.map((r) => ball(r))).state.result;
    };
    expect(end(2)).toMatchObject({ kind: 'win', text: 'Beta won by 3 wickets' });
    expect(end(1, 0, 0, 0, 0, 0)).toMatchObject({ kind: 'tie' });
    expect(end(0, 0, 0, 0, 0, 0)).toMatchObject({ kind: 'win', text: 'Alpha won by 1 run' });
  });

  it('a target that is reached already ends the match, and penalty runs raise a revised target', () => {
    const g = second();
    g.add(reduceOvers(g.state, 5, 20)).add(penalty(g.state, 'bowling'));
    expect([target(g.state), g.state.inn[0].tot]).toEqual([25, 77]);
    g.add(penalty(g.state, 'batting')).add(reduceOvers(g.state, 4, 5));
    expect(g.state.result).toMatchObject({ kind: 'win', text: 'Beta won by 3 wickets' });
  });
});

describe('a stopped match (AC-20, AC-93)', () => {
  it('has a reason, no winner and no more events until Undo', () => {
    const g = play(start(), ball(1));
    for (const why of ['', '  ']) expect(() => stopMatch(g.state, 'no_result', why)).toThrow('Type the reason.');
    g.add(stopMatch(g.state, 'no_result', ' Rain '));
    expect(g.state.result).toEqual({ kind: 'no_result', reason: 'Rain' });
    expect(resultText(g.state.result!)).toBe('No result: Rain');
    expect(cardText(g.state)).toContain('No result: Rain');
    for (const next of [() => playBall(g.state, ball(1)), () => penalty(g.state, 'batting'), () => reduceOvers(g.state, 1), () => stopMatch(g.state, 'abandoned', 'x')]) expect(next).toThrow(/over/);
    g.remove(undoEvents(g.events));
    expect(play(g, ball(1)).inn.tot).toBe(2);
  });
  it('can stop before the first batter', () => {
    const g = new Game(setup());
    g.add(stopMatch(g.state, 'abandoned', 'Wet ground'));
    expect(resultText(g.state.result!)).toBe('Match abandoned: Wet ground');
  });
});

describe('super over (AC-19, AC-80, AC-81, AC-82, AC-94, AC-152)', () => {
  /** Two batters and a bowler of the open innings. */
  const openers = (g: Game, bowler = 0) => {
    const { teams } = g.cfg, { bat, bowl } = g.inn;
    return g.add(bringIn(g.state, teams[bat].xi[0].id)).add(bringIn(g.state, teams[bat].xi[1].id)).add(setBowler(g.state, teams[bowl].xi[bowler].id));
  };
  const over = (g: Game, ...runs: number[]) => play(g, ...runs.map((r) => ball(r)));
  /** The striker is bowled. */
  const out = (g: Game) => play(g, ball(0, 'none', { type: 'bowled', playerOut: g.cfg.teams[g.inn.bat].xi[g.inn.st!].id }));
  /** Alpha 4, Beta 4. */
  const tied = (size = 5) => {
    const g = openers(new Game(setup({ overs: 1 }, size)));
    return over(openers(over(g, 4, 0, 0, 0, 0, 0)), 4, 0, 0, 0, 0, 0);
  };
  const begin = (g: Game) => g.add(startSuperOver(g.state));

  it('is offered after a tie only, and the side that batted second bats first', () => {
    const g = start();
    expect(() => startSuperOver(g.state)).toThrow('only for a tied match');
    const t = tied(), main = [calc(t.state, 0), calc(t.state, 1)];
    expect(() => playBall(t.state, ball(1))).toThrow('The match is over');
    begin(t);
    expect([t.state.result, t.inn.bat, t.inn.so, t.inn.overs, t.state.inn.length]).toEqual([null, 'B', 1, 1, 3]);
    expect(() => startSuperOver(t.state)).toThrow('only for a tied match');
    over(openers(t), 1, 0, 0, 0, 0, 0);
    expect([t.inn.bat, target(t.state)]).toEqual(['A', 2]);
    over(openers(t), 1, 1);
    expect(t.state.result).toEqual({ kind: 'win', winner: t.cfg.teams.A.id, text: 'Match tied. Alpha won the super over' });
    expect(t.inn.legal).toBe(2); // the target was passed
    expect([calc(t.state, 0), calc(t.state, 1)]).toEqual(main);
    expect(t.state.inn.map((_, k) => inningsName(t.state, k))).toEqual(['1st innings', '2nd innings', 'Super over, 1st innings', 'Super over, 2nd innings']);
    expect(cardText(t.state)).toContain('Beta · Super over, 1st innings 1/0 (1.0 ov)');
    expect(() => startSuperOver(t.state)).toThrow('only for a tied match');
  });

  it('that is tied offers another, and the side that batted last bats first', () => {
    const g = begin(tied());
    over(openers(g), 0, 0, 0, 0, 0, 0);
    over(openers(g), 0, 0, 0, 0, 0, 0);
    expect(g.state.result).toEqual({ kind: 'tie', text: 'Match tied, super over tied' });
    begin(g);
    expect([g.inn.bat, g.inn.so, inningsName(g.state, 4)]).toEqual(['A', 2, 'Super over 2, 1st innings']);
    over(openers(g), 6, 0, 0, 0, 0, 0);
    const again = new Game(g.cfg).add(g.events.map(({ innings, kind, payload }) => ({ innings, kind, payload }) as EventDraft));
    over(openers(g), 0, 0, 0, 0, 0, 0);
    expect(g.state.result).toMatchObject({ kind: 'win', winner: g.cfg.teams.A.id, text: 'Match tied. Alpha won super over 2' });
    over(openers(again), 6, 0, 0, 0, 0, 0);
    expect(again.state.result).toEqual({ kind: 'tie', text: 'Match tied, 2 super overs tied' });
  });

  it('ends an innings after 2 wickets, or 1 when a side has 2 players', () => {
    const g = openers(begin(tied()));
    out(g).add(bringIn(g.state, b(3)));
    out(g);
    expect([g.state.inn.length, g.state.inn[2].wk, g.state.inn[2].legal]).toEqual([4, 2, 2]);
    expect(out(openers(begin(tied(2)))).state.inn.length).toBe(4);
  });

  it('has 3 batters and 1 bowler for each side', () => {
    const g = openers(begin(tied()));
    g.add(retire(g.state, b(1), 'hurt')).add(bringIn(g.state, b(3)));
    g.add(retire(g.state, b(2), 'hurt'));
    expect(() => bringIn(g.state, b(4))).toThrow('Only 3 players');
    expect(() => g.add([{ innings: 3, kind: 'batter_in', payload: { player: b(4), end: 'non_striker' } }])).toThrow(/batter 4 of a super over/);
    g.events = g.events.filter((e) => e.kind !== 'batter_in' || e.payload.player !== b(4));
    // One who is hurt comes back, or the scorer ends the innings.
    expect(new Game(g.cfg).add(copy(g)).add(endInnings(g.state)).state.inn.length).toBe(4);
    g.add(bringIn(g.state, b(1)));
    const wide = play(g, ball(0, 'wd'));
    expect(() => setBowler(wide.state, a(2))).toThrow('before the first ball of an over');
    expect(() => wide.add([{ innings: 3, kind: 'bowler_change', payload: { bowler: a(2) } }])).toThrow(/1 bowler/);
  });
  const copy = (g: Game) => g.events.filter((e) => e.deletedAt === null).map(({ innings, kind, payload }) => ({ innings, kind, payload }) as EventDraft);

  it('cannot be stopped or reduced, and its penalty runs count in it only', () => {
    const g = openers(begin(tied()));
    expect(() => stopMatch(g.state, 'no_result', 'Rain')).toThrow('cannot be stopped');
    expect(() => reduceOvers(g.state, 1)).toThrow('Only the overs');
    expect(() => new Game(g.cfg).add([...copy(g), { innings: 3, kind: 'result_override', payload: { kind: 'no_result', reason: 'Rain' } }])).toThrow(/cannot be stopped/);
    expect(() => new Game(g.cfg).add([...copy(g), { innings: 3, kind: 'reduce', payload: { innings: 3, overs: 1 } }])).toThrow(MatchDataError);
    g.add(penalty(g.state, 'bowling'));
    over(g, 1, 0, 0, 0, 0, 0);
    expect(g.inn.tot).toBe(5); // more than the target of 2
    expect(g.state.result).toMatchObject({ kind: 'win', winner: g.cfg.teams.A.id });
    const h = begin(tied());
    over(openers(h), 1, 0, 0, 0, 0, 0);
    h.add(penalty(h.state, 'bowling'));
    expect([target(h.state), ...h.state.inn.map((i) => i.tot)]).toEqual([7, 4, 4, 6, 0]);
  });

  it('a revised target of the match is not the target of the super over', () => {
    const g = openers(new Game(setup({ overs: 2 }, 5)));
    over(g, 6, 0, 0, 0, 0, 0).add(setBowler(g.state, b(2)));
    over(g, 0, 0, 0, 0, 0, 0).add(reduceOvers(g.state, 1, 3));
    over(openers(g), 2, 0, 0, 0, 0, 0);
    expect(g.state.result).toMatchObject({ kind: 'tie' });
    over(openers(begin(g)), 0, 0, 0, 0, 0, 0);
    expect([target(g.state), target(g.state, 1), reducedText(g.state, 2)]).toEqual([1, 3, null]);
  });

  it('Undo takes back one choice, then the start, then the last ball of the match', () => {
    const g = begin(tied());
    g.add(bringIn(g.state, b(2))).add(bringIn(g.state, b(1)));
    for (const st of [1, null]) {
      g.remove(undoEvents(g.events));
      expect([g.inn.so, g.inn.st, g.inn.ns]).toEqual([1, st, null]);
    }
    g.remove(undoEvents(g.events));
    expect([g.state.inn.length, g.state.result]).toEqual([2, { kind: 'tie', text: 'Match tied' }]);
    g.remove(undoEvents(g.events));
    expect([g.state.result, g.inn.legal]).toEqual([null, 5]);
  });

  it('counts wides, no balls, a free hit and penalty runs of the batting side', () => {
    const g = openers(begin(tied()));
    play(g, ball(0, 'wd'), ball(1, 'nb'));
    expect([g.inn.free, g.inn.legal, g.inn.tot]).toEqual([true, 0, 3]);
    expect(() => out(g)).toThrow('can only be run out');
    over(g, 0, 0, 0, 0, 0).add(penalty(g.state, 'batting'));
    expect([g.inn.legal, g.inn.tot]).toEqual([5, 8]);
    over(g, 0);
    expect([g.inn.bat, target(g.state), g.inn.free, g.state.inn[0].tot, g.state.inn[1].tot]).toEqual(['A', 9, false, 4, 4]);
    openers(g).add(penalty(g.state, 'batting'));
    expect(g.state.result).toBeNull();
    g.add(penalty(g.state, 'batting')); // 10 runs without a ball
    expect(g.state.result).toMatchObject({ kind: 'win', winner: g.cfg.teams.A.id });
  });

  it('is refused after a stored tie that did not come from two finished innings (SR-27)', () => {
    const start = (g: Game) => ({ innings: g.state.inn.length + 1, kind: 'super_over_start', payload: {} }) as EventDraft;
    const first = openers(new Game(setup({ overs: 1 }))), second = openers(over(openers(new Game(setup({ overs: 1 }))), 0, 0, 0, 0, 0, 0));
    for (const g of [first, second]) {
      // A row that did not pass the schema.
      const [stop] = rows(stopMatch(g.state, 'no_result', 'Rain'), g.events.length), [next] = rows([start(g)], g.events.length + 1);
      const tie = { ...stop, payload: { kind: 'tie', text: 'Match tied' } } as unknown as MatchEvent;
      expect(() => replay(g.cfg, [...g.events, tie, next])).toThrow(/only after a tie/);
    }
    const g = tied();
    expect(() => new Game(g.cfg).add([...copy(g), { innings: 3, kind: 'batter_in', payload: { player: b(1), end: 'striker' } }])).toThrow(/after the match ended/);
    begin(g);
    for (const player of [a(1), uuid(999)]) expect(() => new Game(g.cfg).add([...copy(g), { innings: 3, kind: 'batter_in', payload: { player, end: 'striker' } }])).toThrow(/not in the playing XI of Beta/);
  });

  it('a super over that starts in the wrong innings is refused', () => {
    const g = tied();
    for (const innings of [2, 4]) expect(() => new Game(g.cfg).add([...copy(g), { innings, kind: 'super_over_start', payload: {} }])).toThrow(/innings 3 is next/);
  });
});

describe('stored events', () => {
  const p = (over: Partial<BallPayload> = {}): EventDraft =>
    ({ innings: 1, kind: 'ball', payload: { runs: 0, extra: 'none', boundary: false, striker: a(1), nonStriker: a(2), bowler: b(1), ...over } });
  const inn = (player: string, end: 'striker' | 'non_striker', innings = 1): EventDraft => ({ innings, kind: 'batter_in', payload: { player, end } });
  const bowl = (bowler: string, innings = 1): EventDraft => ({ innings, kind: 'bowler_change', payload: { bowler } });
  const open = [inn(a(1), 'striker'), inn(a(2), 'non_striker'), bowl(b(1))];

  it('opens a match that breaks a newer rule: bowled on a free hit (AC-64)', () => {
    const s = replay(setup(), rows([...open, p({ extra: 'nb' }), p({ wicket: { type: 'bowled', playerOut: a(1) } })]));
    expect([calc(s, 0).tot, calc(s, 0).wk]).toEqual([1, 1]);
  });

  it('finds the side that bats first from the first batter when the toss is not stored', () => {
    expect(replay(setup({ first: null }), rows([inn(b(1), 'striker')])).inn[0].bat).toBe('B');
    expect(() => replay(setup({ first: null }), [])).toThrow(MatchDataError);
  });

  it('skips undone events and does not depend on the order of the list', () => {
    const list = rows([...open, p({ runs: 2 }), p({ runs: 4 })]);
    list[4].deletedAt = list[4].createdAt;
    expect(calc(replay(setup(), [...list].reverse()), 0).tot).toBe(2);
  });

  const out = p({ wicket: { type: 'bowled', playerOut: a(1) } });
  it('never leaves one player at both ends', () => {
    const s = replay(setup(), rows([inn(a(1), 'striker'), inn(a(1), 'non_striker')]));
    expect([s.inn[0].st, s.inn[0].ns]).toEqual([null, 0]);
  });

  const gone = (player: string, mode: 'hurt' | 'out'): EventDraft => ({ innings: 1, kind: 'retire', payload: { player, mode } });
  const end: EventDraft = { innings: 1, kind: 'innings_end', payload: {} };
  const reduce = (overs: number, revisedTarget?: number, of = 1): EventDraft => ({ innings: 1, kind: 'reduce', payload: { innings: of, overs, ...(revisedTarget && { revisedTarget }) } });
  const stop: EventDraft = { innings: 1, kind: 'result_override', payload: { kind: 'no_result', reason: 'Rain' } };
  const cases: [string, EventDraft[], RegExp][] = [
    ['a batter outside the playing XI', [inn(uuid(999), 'striker')], /not in the playing XI of Alpha/],
    ['a batter of the other side', [inn(b(1), 'striker')], /not in the playing XI of Alpha/],
    ['a bowler of the batting side', [bowl(a(3))], /not in the playing XI of Beta/],
    ['a batter who is out coming in again', [...open, out, inn(a(1), 'striker')], /already out/],
    ['a batter brought in again at the same end', [...open, inn(a(1), 'striker')], /already at that end/],
    ['a not-out batter who is replaced, at the end of the list', [...open, inn(a(3), 'striker')], /not out was replaced/],
    ['a not-out batter who is replaced before a ball', [...open, inn(a(3), 'striker'), p({ striker: a(3) })], /not out was replaced/],
    ['two not-out batters who are replaced', [...open, inn(a(3), 'striker'), inn(a(4), 'non_striker')], /not out was replaced/],
    ['a ball after a batter moved ends and left one end empty', [...open, inn(a(1), 'non_striker'), inn(a(2), 'striker'), inn(a(1), 'striker'), p()], /not out was replaced/],
    ['a ball with a batter who is not at the crease', [...open, p({ striker: a(3) })], /not the batters at the crease/],
    ['a ball with the same batter twice', [...open, p({ nonStriker: a(1) })], /same player/],
    ['a ball by another bowler', [...open, p({ bowler: b(2) })], /not the bowler/],
    ['an out player who is not at the crease', [...open, p({ wicket: { type: 'run_out', playerOut: a(3) } })], /not at the crease/],
    ['a fielder of the batting side', [...open, p({ wicket: { type: 'caught', playerOut: a(1), fielder: a(4) } })], /not in the playing XI of Beta/],
    ['an innings that is not open', [...open, bowl(a(1), 2)], /innings 2, but innings 1 is open/],
    ['a ball after the innings ended', [...open, ...Array.from({ length: 6 }, () => p()), p()], /innings 1, but innings 2 is open/],
    ['a retired batter who is not at the crease', [...open, gone(a(3), 'hurt')], /is not at the crease/],
    ['a batter who retires twice', [...open, gone(a(1), 'hurt'), gone(a(1), 'out')], /is not at the crease/],
    ['a retired batter of the other side', [...open, gone(b(1), 'out')], /not in the playing XI of Alpha/],
    ['a retired out batter coming in again', [...open, gone(a(1), 'out'), inn(a(1), 'striker')], /already out/],
    ['a ball before the retired batter is replaced', [...open, gone(a(1), 'hurt'), p()], /not the batters at the crease/],
    ['an end of the innings with both batters in', [...open, end], /another batter can come in/],
    ['an end of the innings while a new batter is left', [...open, gone(a(1), 'hurt'), end], /another batter can come in/],
    ['an end of the innings before the opening batters', [end], /another batter can come in/],
    ['more overs', [...open, reduce(2)], /less than 1/],
    ['a reduction of another innings', [...open, reduce(1, undefined, 2)], /innings that is open/],
    ['a ball after the match was stopped', [...open, stop, p()], /after the match ended/],
    ['a second stop', [...open, stop, stop], /after the match ended/],
    ['a super over without a tie', [...open, { innings: 2, kind: 'super_over_start', payload: {} }], /only after a tie/],
    ['innings 3 without its start', [...open, { ...p(), innings: 3 }], /innings 1 is open/],
  ];
  it.each(cases)('stops on %s and names the match and the event (AC-88)', (_name, drafts, why) => {
    const cfg = setup({ overs: 1 });
    const err = (() => { try { replay(cfg, rows(drafts)); } catch (e) { return e; } })();
    expect(err).toBeInstanceOf(MatchDataError);
    expect(err).toMatchObject({ matchId: MATCH, seq: drafts.length - 1, message: expect.stringMatching(why) });
    expect((err as Error).message).toContain(`Match ${MATCH}, event ${drafts.length - 1}`);
  });
  it('stops on a ball after the match ended, and on an event of another match (AC-88)', () => {
    const all = [...open, ...Array.from({ length: 6 }, () => p()), inn(b(1), 'striker', 2), inn(b(2), 'non_striker', 2), bowl(a(1), 2)];
    const win: EventDraft = { ...p({ runs: 1, striker: b(1), nonStriker: b(2), bowler: a(1) }), innings: 2 };
    expect(replay(setup({ overs: 1 }), rows([...all, win])).result?.kind).toBe('win');
    expect(() => replay(setup({ overs: 1 }), rows([...all, win, win]))).toThrow(new MatchDataError(MATCH, all.length + 1, "a 'ball' event after the match ended"));
    expect(() => replay(setup(), rows(open).map((e) => ({ ...e, matchId: uuid(77) })))).toThrow(new MatchDataError(MATCH, 0, `belongs to match ${uuid(77)}`));
  });
  it('gives no figures for an innings that does not exist', () => {
    expect(() => calc(replay(setup(), []), 1)).toThrow('Innings 2 does not exist');
  });
});

describe('AC-10: the toss', () => {
  it('decides who bats first, and has a line on the scorecard', () => {
    expect((['A', 'B'] as const).flatMap((winner) => (['bat', 'bowl'] as const).map((decision) => battingFirst({ winner, decision })))).toEqual(['A', 'B', 'B', 'A']);
    const cfg = setup({ toss: { winner: 'B', decision: 'bowl' } });
    expect(tossText(cfg)).toBe('Beta won the toss and chose to bowl');
    expect(cardText(replay(cfg, [])).split('\n')[1]).toBe('Beta won the toss and chose to bowl');
  });
  it('has no line for a match made without a toss', () => {
    expect(tossText(setup())).toBeNull();
    expect(cardText(replay(setup(), []))).not.toContain('toss');
  });
});
