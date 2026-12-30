// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { a, b, Game, setup, uuid } from './__tests__/kit';
import { bringIn, playBall, setBowler, type BallInput } from './actions';
import { career, filterKeys, filterMatches, lastInnings, type CareerMatch } from './career';
import { playerFigures, type BatFigures, type BowlFigures, type PlayerFigures } from './leaders';

const bat = (r: number, balls: number, f: number, s: number, out = true, id = 'Ann'): BatFigures => ({ id, team: 'X', r, b: balls, f, s, out });
const bowl = (bl: number, m: number, r: number, w: number, id = 'Ann'): BowlFigures => ({ id, team: 'X', w, r, bl, m });
const match = (over: Partial<PlayerFigures>): PlayerFigures => ({ bat: [], bowl: [], field: [], ...over });
/** The record as "label value". */
const show = (matches: PlayerFigures[], id = 'Ann') => career(id, matches).parts.map((p) => p.rows.map(([k, v]) => `${k} ${v}`));

describe('AC-31: five matches, worked out by hand', () => {
  // Bat:  56* off 40, 100 off 60, 0 off 1 out, 0* off 0, did not bat. Runs 156 off 101, 2 times out: 156 / 2 = 78.00; 15600 / 101 = 154.5.
  // Ball: 24-1-20-3, 24-0-18-3, 30-2-25-5, 7-0-9-0, did not bowl. 85 balls = 14.1 overs, 72 runs, 11 wickets: 72 / 11 = 6.55; 432 / 85 = 5.08; 85 / 11 = 7.7.
  const other = bat(77, 50, 9, 3, true, 'Bob');
  const season = [
    match({ bat: [bat(56, 40, 5, 2, false), other], bowl: [bowl(24, 1, 20, 3), bowl(24, 0, 1, 6, 'Bob')], field: [{ id: 'Ann', team: 'X', c: 2, ro: 0, st: 0 }] }),
    match({ bat: [bat(100, 60, 11, 4)], bowl: [bowl(24, 0, 18, 3)], field: [{ id: 'Bob', team: 'X', c: 4, ro: 1, st: 1 }] }),
    match({ bat: [bat(0, 1, 0, 0)], bowl: [bowl(30, 2, 25, 5)], field: [{ id: 'Ann', team: 'X', c: 1, ro: 1, st: 1 }] }),
    match({ bat: [bat(0, 0, 0, 0, false)], bowl: [bowl(7, 0, 9, 0)] }),
    match({ bat: [other] }),
  ];
  it('every column', () => {
    expect(career('Ann', season).matches).toBe(5);
    expect(show(season)).toEqual([
      ['Innings 4', 'Not outs 2', 'Runs 156', 'Balls 101', 'Highest 100', 'Average 78.00', 'Strike rate 154.5', '50s 1', '100s 1', '4s 16', '6s 6', 'Ducks 1'],
      ['Overs 14.1', 'Maidens 3', 'Runs 72', 'Wickets 11', 'Best 5/25', 'Average 6.55', 'Economy 5.08', 'Strike rate 7.7', '3-wkt hauls 2', '5-wkt hauls 1'],
      ['Catches 3', 'Run outs 1', 'Stumpings 1'],
    ]);
  });

  it('best bowling with equal wickets is the one with fewer runs, and a not out is higher than an out', () => {
    expect(show(season.slice(0, 2))[1]).toContain('Best 3/18');
    for (const list of [[bat(9, 5, 0, 0), bat(9, 8, 0, 0, false)], [bat(9, 8, 0, 0, false), bat(9, 5, 0, 0)]]) expect(show([match({ bat: list })])[0]).toContain('Highest 9*');
  });

  it('the limits: 49, 50, 99 and 100 runs; 2, 3, 4 and 5 wickets', () => {
    for (const [r, fifties, hundreds] of [[49, 0, 0], [50, 1, 0], [99, 1, 0], [100, 0, 1]])
      expect(show([match({ bat: [bat(r, 50, 0, 0)] })])[0], `${r} runs`).toEqual(expect.arrayContaining([`50s ${fifties}`, `100s ${hundreds}`]));
    for (const [w, three, five] of [[2, 0, 0], [3, 1, 0], [4, 1, 0], [5, 0, 1]])
      expect(show([match({ bowl: [bowl(24, 0, 10, w)] })])[1], `${w} wickets`).toEqual(expect.arrayContaining([`3-wkt hauls ${three}`, `5-wkt hauls ${five}`]));
  });

  it('never shows 0 for a number that cannot be worked out', () => {
    const [batting, bowling] = show([match({ bat: [bat(0, 0, 0, 0, false)], bowl: [bowl(0, 0, 3, 0)] })]);
    expect(batting).toEqual(expect.arrayContaining(['Highest 0*', 'Average –', 'Strike rate –']));
    expect(bowling).toEqual(expect.arrayContaining(['Overs 0.0', 'Best 0/3', 'Average –', 'Economy –', 'Strike rate –']));
  });

  it('a player who only fielded, and a player without a match', () => {
    expect(show([match({})])).toEqual([[], [], ['Catches 0', 'Run outs 0', 'Stumpings 0']]);
    expect([career('Ann', []).matches, show([])]).toEqual([0, [[], [], ['Catches 0', 'Run outs 0', 'Stumpings 0']]]);
  });
});

describe('filters and the last innings', () => {
  const played = (n: number, over: Partial<CareerMatch> = {}): CareerMatch =>
    ({ ...match({ bat: [bat(n, 10, 0, 0)] }), id: `m${n}`, at: new Date(Date.UTC(2027, 0, n, 9)).toISOString(), team: 'X', against: 'Y', tournamentId: null, ballType: 'tennis', ...over });
  const runs = (all: CareerMatch[], filter: string) => show(filterMatches(all, filter))[0][2];

  it('AC-32: each filter counts its own matches only', () => {
    const all = [played(1, { tournamentId: 'X' }), played(2, { team: 'Z', against: 'X' }), played(4, { ballType: 'leather' }), played(8, { tournamentId: 'cup', ballType: 'leather' })];
    expect(['all', 'tournament:X', 'tournament:cup', 'team:X', 'team:Z', 'ball:tennis', 'ball:leather'].map((f) => runs(all, f)))
      .toEqual(['Runs 15', 'Runs 1', 'Runs 8', 'Runs 13', 'Runs 2', 'Runs 3', 'Runs 12']);
    expect(filterKeys(all[1])).toEqual(['team:Z', 'ball:tennis']); // no tournament
    expect(filterKeys(all[3])).toEqual(['tournament:cup', 'team:X', 'ball:leather']);
  });

  it('AC-141: the last 10, newest first, without a match where the player did not bat or bowl', () => {
    const all = [3, 12, 1, 7, 9, 2, 11, 5, 4, 10, 6, 8].map((n) => played(n));
    all.push(played(20, { bat: [bat(50, 20, 0, 0, true, 'Bob')], bowl: [bowl(6, 0, 1, 1, 'Bob')], field: [{ id: 'Ann', team: 'X', c: 1, ro: 0, st: 0 }] }));
    expect(lastInnings('Ann', all).map((x) => x.id)).toEqual(['m12', 'm11', 'm10', 'm9', 'm8', 'm7', 'm6', 'm5', 'm4', 'm3']);
    expect(lastInnings('Ann', [played(20, { bat: [] })])).toEqual([]);
  });

  it('AC-141: the text of batting and bowling', () => {
    const row = (over: Partial<CareerMatch>) => { const [{ bat: x, bowl: y }] = lastInnings('Ann', [played(1, over)]); return [x, y]; };
    expect(row({ bat: [bat(77, 50, 0, 0, true, 'Bob'), bat(56, 40, 5, 2, false)], bowl: [bowl(24, 0, 1, 6, 'Bob'), bowl(22, 1, 20, 3)] })).toEqual(['56* (40)', '3/20 (3.4 ov)']);
    expect(row({})).toEqual(['1 (10)', null]);
    expect(row({ bat: [], bowl: [bowl(0, 0, 3, 0)] })).toEqual([null, '0/3 (0.0 ov)']);
  });
});

describe('AC-137: fours, maidens and fielding go to the right player', () => {
  it('from the balls of a match', () => {
    const g = new Game(setup({ overs: 2 }, 9));
    const ball = (runs: number, wicket?: Omit<NonNullable<BallInput['wicket']>, 'playerOut'>, extra: BallInput['extra'] = 'none', boundary = runs === 4) =>
      g.add(playBall(g.state, { runs, extra, boundary, wicket: wicket && { ...wicket, playerOut: g.cfg.teams.A.xi[g.inn.st!].id } }));
    const next = (n: number) => g.add(bringIn(g.state, a(n)));
    next(1); next(2);
    g.add(setBowler(g.state, b(1)));
    ball(0, { type: 'caught', fielder: b(3) }); next(3);
    ball(0, { type: 'caught_and_bowled' }); next(4);
    ball(0, { type: 'stumped', fielder: b(2) }); next(5);
    ball(0, { type: 'run_out', fielder: b(3) }); next(6);
    ball(0, { type: 'caught' }); next(7); // not recorded
    ball(0, { type: 'bowled' }); next(8);
    g.add(setBowler(g.state, b(2)));
    ball(4);
    ball(4, undefined, 'none', false); // four that was run
    ball(4, undefined, 'lb');
    ball(0, { type: 'caught', fielder: b(3) });
    const { bat: batters, bowl: bowlers, field } = playerFigures(g.state), team = uuid(3);
    expect(field).toEqual([
      { id: b(3), team, c: 2, ro: 1, st: 0 },
      { id: b(1), team, c: 1, ro: 0, st: 0 },
      { id: b(2), team, c: 0, ro: 0, st: 1 },
    ]);
    expect(bowlers.map((x) => [x.id, x.m, x.w])).toEqual([[b(1), 1, 5], [b(2), 0, 1]]);
    expect(batters.map((x) => x.f).reduce((x, y) => x + y)).toBe(1);
  });
});
