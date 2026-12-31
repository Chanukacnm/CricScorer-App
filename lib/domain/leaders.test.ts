// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { a, b, Game, setup, uuid } from './__tests__/kit';
import { bringIn, penalty, playBall, retire, setBowler, type BallInput } from './actions';
import { calc } from './engine';
import { leaders, playerFigures, type BatFigures, type BowlFigures, type LeaderList, type PlayerFigures } from './leaders';

const bat = (id: string, r: number, balls: number, s = 0, out = true, team = 'X'): BatFigures => ({ id, team, r, b: balls, f: 0, s, out });
const bowl = (id: string, w: number, r: number, bl: number, team = 'Y'): BowlFigures => ({ id, team, w, r, bl, m: 0 });
const match = (batters: BatFigures[], bowlers: BowlFigures[] = []): PlayerFigures => ({ bat: batters, bowl: bowlers, field: [] });
const lists = (...m: PlayerFigures[]) => leaders(m, (id) => id);
const show = (list: LeaderList, ...m: PlayerFigures[]) => lists(...m)[list].rows.map((r) => `${r.place} ${r.id} ${r.text}`);

describe('AC-29: the seven lists, worked out by hand', () => {
  // Three matches. Totals with the bat:
  //   Ann 50 + 10 = 60 off 30 + 10 = 40, 2 + 0 sixes. Bob 45* + 15 = 60 off 20 + 10 = 30, 3 + 1 sixes.
  //   Cat 45 off 20, 1 six. Dan 30 off 29. Eve 20 off 40. Fay 5 off 2, 1 six. Gil 0 off 3.
  // Totals with the ball:
  //   Pat 2/10 + 1/30 = 3/40 in 48 balls. Quin 3/40 in 24. Ray 3/20 in 36. Sam 1/5 in 35. Tim 0/12 in 36. Una 2/10 in 12.
  const season = [
    match([bat('Ann', 50, 30, 2), bat('Bob', 45, 20, 3, false), bat('Cat', 45, 20, 1), bat('Gil', 0, 3)], [bowl('Pat', 2, 10, 24), bowl('Quin', 3, 40, 24), bowl('Ray', 3, 20, 36)]),
    match([bat('Ann', 10, 10), bat('Bob', 15, 10, 1), bat('Dan', 30, 29)], [bowl('Pat', 1, 30, 24), bowl('Sam', 1, 5, 35)]),
    match([bat('Eve', 20, 40), bat('Fay', 5, 2, 1)], [bowl('Tim', 0, 12, 36), bowl('Una', 2, 10, 12)]),
  ];
  it.each<[LeaderList, string[]]>([
    ['runs', ['1 Bob 60 (30 balls)', '2 Ann 60 (40 balls)', '3 Cat 45 (20 balls)', '4 Dan 30 (29 balls)', '5 Eve 20 (40 balls)']],
    ['wickets', ['1 Ray 3 (20 runs)', '2 Pat 3 (40 runs)', '2 Quin 3 (40 runs)', '4 Una 2 (10 runs)', '5 Sam 1 (5 runs)']],
    ['high', ['1 Ann 50 (30 balls)', '2 Bob 45* (20 balls)', '3 Cat 45 (20 balls)', '4 Dan 30 (29 balls)', '5 Eve 20 (40 balls)']],
    ['best', ['1 Ray 3/20 (6.0 ov)', '2 Quin 3/40 (4.0 ov)', '3 Una 2/10 (2.0 ov)', '4 Pat 2/10 (4.0 ov)', '5 Sam 1/5 (5.5 ov)']],
    ['sixes', ['1 Bob 4 (30 balls)', '2 Ann 2 (40 balls)', '3 Fay 1 (2 balls)', '4 Cat 1 (20 balls)']],
    // Bob 60 off 30 = 200.0, Ann 60 off 40 = 150.0, Eve 20 off 40 = 50.0. Cat (20 balls) and Dan (29) faced too few.
    ['strike', ['1 Bob 200.0 (60 off 30)', '2 Ann 150.0 (60 off 40)', '3 Eve 50.0 (20 off 40)']],
    // Tim 12 in 6 = 2.00, Ray 20 in 6 = 3.33, Pat 40 in 8 = 5.00. Sam bowled 35 balls, one too few.
    ['economy', ['1 Tim 2.00 (12 runs, 6.0 ov)', '2 Ray 3.33 (20 runs, 6.0 ov)', '3 Pat 5.00 (40 runs, 8.0 ov)']],
  ])('%s', (list, expected) => expect(show(list, ...season)).toEqual(expected));

  it('the last rule of each order decides when the main figure is equal', () => {
    expect(show('strike', match([bat('A', 30, 30), bat('B', 40, 40)]))).toEqual(['1 B 100.0 (40 off 40)', '2 A 100.0 (30 off 30)']);
    expect(show('economy', match([], [bowl('A', 1, 36, 36), bowl('B', 2, 42, 42)]))).toEqual(['1 B 6.00 (42 runs, 7.0 ov)', '2 A 6.00 (36 runs, 6.0 ov)']);
    expect(show('high', match([bat('A', 9, 9), bat('B', 9, 8)]))).toEqual(['1 B 9 (8 balls)', '2 A 9 (9 balls)']);
  });

  it('the best innings and the best spell can come in a later match', () => {
    const m = [match([bat('A', 5, 9)], [bowl('P', 1, 9, 6)]), match([bat('A', 8, 9)], [bowl('P', 2, 9, 6)]), match([bat('A', 7, 9)], [bowl('P', 1, 0, 6)])];
    expect([show('high', ...m), show('best', ...m)]).toEqual([['1 A 8 (9 balls)'], ['1 P 2/9 (1.0 ov)']]);
  });

  it('nobody: every list is empty', () => {
    for (const top of [...Object.values(lists()), ...Object.values(lists(match([bat('A', 0, 1)], [bowl('B', 0, 0, 1)])))]) expect(top).toEqual({ rows: [], more: 0 });
  });
});

describe('AC-131: equal players', () => {
  it('share a place in the order of their names, and those after the fifth are counted', () => {
    const m = match([bat('1', 9, 9), ...['u', 't', 's', 'r', 'q', 'p'].map((id) => bat(id, 4, 3)), bat('z', 4, 4)]);
    expect(leaders([m], (id) => ({ p: 'Zoe', u: 'Abe' })[id] ?? id).runs).toEqual({
      rows: ['1', 'u', 'q', 'r', 's'].map((id, i) => ({ id, teams: ['X'], place: i ? 2 : 1, text: i ? '4 (3 balls)' : '9 (9 balls)' })), more: 2,
    });
    expect(lists(match(['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => bat(id, 9 - i, 9)))).runs.more).toBe(0);
  });

  it('a player of two teams has one row with both', () => {
    expect(lists(match([bat('A', 5, 5)]), match([bat('A', 6, 5, 0, true, 'Z')]), match([bat('A', 1, 1)])).runs.rows).toEqual([{ id: 'A', teams: ['X', 'Z'], place: 1, text: '12 (11 balls)' }]);
  });
});

describe('AC-132: the figures of a match are those of its scorecard', () => {
  it('retired out is out for no bowler, retired hurt is not out (AC-143)', () => {
    const g = new Game(setup());
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2))).add(setBowler(g.state, b(1)));
    g.add(playBall(g.state, { runs: 2, extra: 'none', boundary: false }));
    g.add(retire(g.state, a(1), 'out')).add(bringIn(g.state, a(3))).add(retire(g.state, a(2), 'hurt')).add(penalty(g.state, 'batting'));
    const all = playerFigures(g.state);
    expect(all.bat.map((x) => [x.id, x.r, x.out])).toEqual([[a(1), 2, true], [a(2), 0, false], [a(3), 0, false]]);
    expect(all.bowl.map((x) => [x.w, x.r])).toEqual([[0, 2]]);
  });

  it('an innings without a ball gives no figures (AC-146)', () => {
    const g = new Game(setup());
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2)));
    expect(playerFigures(g.state)).toEqual({ bat: [], bowl: [], field: [] });
  });

  it('extras and run outs', () => {
    const g = new Game(setup({ overs: 1 }));
    g.add(bringIn(g.state, a(1))).add(bringIn(g.state, a(2))).add(setBowler(g.state, b(1)));
    const play = (runs: number, extra: BallInput['extra'], boundary = false, wicket?: BallInput['wicket']) => g.add(playBall(g.state, { runs, extra, boundary, wicket }));
    play(0, 'wd');                 // bowler 1
    play(6, 'nb', true);           // a1: 6 off 1, one six; bowler 7
    play(2, 'lb');                 // a1: 1 ball more; not the bowler
    play(4, 'b', true);            // the same
    play(6, 'none');               // a1: 6 run, not over the rope: no six
    play(1, 'none', false, { type: 'run_out', playerOut: a(2) }); // a1 one run, a2 out without a ball
    g.add(bringIn(g.state, a(3)));
    const { bat: batters, bowl: bowlers } = playerFigures(g.state), A = uuid(2), B = uuid(3);
    expect(batters.slice(0, 2)).toEqual([
      { id: a(1), team: A, r: 13, b: 5, f: 0, s: 1, out: false },
      { id: a(2), team: A, r: 0, b: 0, f: 0, s: 0, out: true },
    ]);
    expect(batters.find((x) => x.id === a(4))).toBeUndefined(); // did not bat
    expect(bowlers).toEqual([{ id: b(1), team: B, w: 0, r: 15, bl: 4, m: 0 }]); // 1 + 7 + 6 + 1
    const c = calc(g.state, 0);
    expect([c.B[0].r, c.B[0].b, c.W[0].r, c.W[0].bl]).toEqual([13, 5, 15, 4]);
  });
});
