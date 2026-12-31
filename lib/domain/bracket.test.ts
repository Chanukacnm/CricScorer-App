import { describe, expect, it } from 'vitest';
import { bracket, seedOrder, type Place } from './bracket';
import type { Match, MatchResult } from './types';

const teams = (n: number) => Array.from({ length: n }, (_, i) => `t${i + 1}`);
const match = (round: number, bracketSlot: number, teamA: string, teamB: string, result: MatchResult | null = null, status = result ? 'completed' : 'scheduled') =>
  ({ id: `${round}/${bracketSlot}`, round, bracketSlot, teamA, teamB, result, status }) as Match;
const win = (winner: string): MatchResult => ({ kind: 'win', winner, text: 'won' });
const sides = (p: Place) => [p.a, p.b].map((e) => (!e ? 'bye' : 'team' in e ? e.team : `W${e.from}`)).join(' v ');
const shape = (rounds: Place[][]) => rounds.map((r) => r.map(sides));

describe('the bracket (AC-24, AC-28)', () => {
  it('puts the best seeds far apart', () => {
    expect(seedOrder(2)).toEqual([1, 2]);
    expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });

  it.each(Array.from({ length: 31 }, (_, i) => i + 2))('%i teams: the right rounds and byes, and one winner when every match is played', (n) => {
    const draw = teams(n), rounds = Math.ceil(Math.log2(n)), played: Match[] = [];
    let now = bracket(draw, []);
    expect(now).toHaveLength(rounds);
    const byes = now[0].filter((p) => !p.b);
    expect(byes).toHaveLength(2 ** rounds - n);
    // The first seeds have the byes, and there is no bye after round 1.
    expect(byes.map((p) => p.winner).sort()).toEqual(draw.slice(0, byes.length).sort());
    expect(now.slice(1).flat().every((p) => p.b)).toBe(true);
    expect(now[0].flatMap((p) => [p.a, p.b]).flatMap((e) => (e && 'team' in e ? [e.team] : [])).sort()).toEqual([...draw].sort());
    expect(now.flat().filter((p) => p.b).map((p) => p.no)).toEqual(Array.from({ length: n - 1 }, (_, i) => i + 1));
    // The better seed wins each match, so the last match is seed 1 v seed 2.
    for (let r = 0; r < rounds; r++) {
      for (const p of now[r]) if (p.b) {
        if (!('team' in p.a) || !('team' in p.b)) throw new Error('not decided');
        const better = draw.indexOf(p.a.team) < draw.indexOf(p.b.team) ? p.a.team : p.b.team;
        played.push(match(p.round, p.slot, p.a.team, p.b.team, win(better)));
      }
      now = bracket(draw, played);
    }
    expect(now.at(-1)![0].winner).toBe('t1');
    expect([played.at(-1)!.teamA, played.at(-1)!.teamB].sort()).toEqual(['t1', 't2']);
  });

  it('5 teams by hand: 4 v 5 is match 1, and the others wait or start in round 2', () => {
    const draw = teams(5);
    expect(shape(bracket(draw, []))).toEqual([['t1 v bye', 't4 v t5', 't2 v bye', 't3 v bye'], ['t1 v W1', 't2 v t3'], ['W2 v W3']]);
    const some = [match(1, 1, 't4', 't5', win('t5')), match(2, 1, 't2', 't3', { kind: 'walk_over', winner: 't3', reason: 'Late' })];
    expect(shape(bracket(draw, some)).slice(1)).toEqual([['t1 v t5', 't2 v t3'], ['W2 v t3']]);
  });

  it('a tie sends nobody through until it is chosen, and no result sends nobody', () => {
    const tie = { kind: 'tie', text: 'Match tied' } as const, final = (r: MatchResult) => bracket(teams(2), [match(1, 0, 't1', 't2', r)])[0][0].winner;
    expect(final(tie)).toBeNull();
    expect(final({ ...tie, through: 't2' })).toBe('t2');
    expect(final({ kind: 'no_result', reason: 'Rain' })).toBeNull();
    expect(final({ kind: 'abandoned', reason: 'Rain', through: 't2' })).toBe('t2');
  });

  it('a match that has not started may have old teams, all else that does not fit is an error', () => {
    const draw = teams(4), first = match(1, 0, 't1', 't4', win('t1'));
    const waiting = bracket(draw, [first, match(2, 0, 't4', 't2')])[1][0];
    expect([sides(waiting), waiting.match?.teamA]).toEqual(['t1 v W2', 't4']);
    for (const [bad, why] of [
      [[match(2, 0, 't1', 't2', null, 'live')], 'Match 3 was not played by the teams'],
      [[match(1, 0, 't4', 't1', win('t1'))], 'Match 1 was not played by the teams'],
      [[match(1, 0, 't1', 't4', win('t2'))], 'The winner of match 1'],
      [[first, { ...first, id: 'x' }], 'the same place'],
      [[match(3, 0, 't1', 't2')], 'no place in the bracket'],
    ] as [Match[], string][]) expect(() => bracket(draw, bad), why).toThrow(why);
    for (const d of [[], ['t1'], ['t1', 't1']]) expect(() => bracket(d, [])).toThrow('2 or more different teams');
  });
});
