import { describe, expect, it } from 'vitest';
import { addBall, calc, newMatch, sampleMatch, undo, type Match } from './scoring';

const players = (p: string) => Array.from({ length: 4 }, (_, i) => `${p}${i + 1}`);
const match = (overs = 2): Match => {
  const m = newMatch({ teams: { A: { name: 'Alpha', pl: players('a') }, B: { name: 'Beta', pl: players('b') } }, overs, first: 'A' });
  m.inn[0].bw = 0;
  return m;
};

describe('scoring', () => {
  it('rotates strike on odd runs and at the end of an over', () => {
    const m = match();
    addBall(m, 1, null, null);
    expect(m.inn[0].st).toBe(1);
    for (let i = 0; i < 5; i++) addBall(m, 0, null, null);
    // Over done: ends change, bowler must be chosen again.
    expect(m.inn[0].st).toBe(0);
    expect(m.inn[0].bw).toBeNull();
    expect(calc(m, 0).legal).toBe(6);
  });

  it('counts wides and no balls as extras without using a legal ball', () => {
    const m = match();
    addBall(m, 0, 'wd', null);
    addBall(m, 4, 'nb', null);
    const c = calc(m, 0);
    expect(c.tot).toBe(6);
    expect(c.legal).toBe(0);
    expect(c.ext).toEqual({ wd: 1, nb: 1, b: 0, lb: 0 });
    expect(c.B[0].r).toBe(4);
    expect(c.B[0].f).toBe(1);
    expect(c.W[0].r).toBe(6);
  });

  it('does not charge byes to the bowler', () => {
    const m = match();
    addBall(m, 2, 'lb', null);
    const c = calc(m, 0);
    expect(c.tot).toBe(2);
    expect(c.W[0].r).toBe(0);
    expect(c.B[0].b).toBe(1);
  });

  it('records a wicket and asks for the next batter', () => {
    const m = match();
    addBall(m, 0, null, { t: 'Bowled', who: 0 });
    const c = calc(m, 0);
    expect(c.wk).toBe(1);
    expect(c.W[0].w).toBe(1);
    expect(m.inn[0].st).toBeNull();
    expect(c.B[0].out?.t).toBe('Bowled');
  });

  it('does not credit run outs to the bowler', () => {
    const m = match();
    addBall(m, 1, null, { t: 'Run out', who: 1 });
    expect(calc(m, 0).W[0].w).toBe(0);
    expect(calc(m, 0).tot).toBe(1);
  });

  it('undo restores the score, batters and bowler', () => {
    const m = match();
    addBall(m, 3, null, null);
    undo(m);
    expect(calc(m, 0).tot).toBe(0);
    expect(m.inn[0].st).toBe(0);
    expect(m.inn[0].bw).toBe(0);
  });

  it('ends the first innings when all out and starts the second', () => {
    const m = match(5);
    for (let i = 0; i < 3; i++) {
      addBall(m, 0, null, { t: 'Caught', who: m.inn[0].st! });
      if (i < 2) m.inn[0].st = calc(m, 0).B.findIndex(b => !b.in);
    }
    expect(m.inn[0].closed).toBe(true);
    expect(m.inn).toHaveLength(2);
    expect(m.inn[1].bat).toBe('B');
  });

  it('declares the chasing side the winner when the target is passed', () => {
    const m = match(1);
    addBall(m, 4, null, null);
    for (let i = 0; i < 5; i++) addBall(m, 0, null, null);
    expect(m.inn).toHaveLength(2);
    m.inn[1].bw = 0;
    addBall(m, 6, null, null);
    expect(m.result).toBe('Beta won by 3 wickets');
    expect(() => addBall(m, 1, null, null)).toThrow();
  });

  it('refuses a ball before the bowler is chosen', () => {
    const m = match();
    m.inn[0].bw = null;
    expect(() => addBall(m, 1, null, null)).toThrow(/bowler/);
  });

  it('builds a sample match that is in the second innings', () => {
    const m = sampleMatch();
    expect(m.inn).toHaveLength(2);
    expect(m.result).toBeNull();
    expect(calc(m, 1).legal).toBeGreaterThan(30);
  });
});
