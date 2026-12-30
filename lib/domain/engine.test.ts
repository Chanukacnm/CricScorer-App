// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { a, b, Game, MATCH, rows, setup, uuid } from './__tests__/kit';
import { bringIn, playBall, setBowler, undoEvents, type BallInput } from './actions';
import { battingFirst, cardText, tossText, calc, chipLabel, desc, dismissal, MatchDataError, replay, type Setup } from './engine';
import type { BallPayload, EventDraft, Wicket } from './types';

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
    ['a retired batter, until 009 adds the rule', [...open, { innings: 1, kind: 'retire', payload: { player: a(3), mode: 'hurt' } }], /no rule for a 'retire'/],
    ['an event kind with no rule', [...open, { innings: 1, kind: 'super_over_start', payload: {} }], /no rule for a 'super_over_start'/],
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
