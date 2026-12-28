import { describe, expect, it } from 'vitest';
import { roundRobin } from './fixtures';

const sizes = Array.from({ length: 31 }, (_, i) => i + 2);

describe('round robin (AC-23)', () => {
  it.each(sizes)('%i teams: every pair once or twice, no team twice in a round, one rests when odd', (n) => {
    const teams = Array.from({ length: n }, (_, i) => `t${i}`);
    for (const double of [false, true]) {
      const all = roundRobin(teams, double), legs = double ? 2 : 1;
      expect(all).toHaveLength((legs * n * (n - 1)) / 2);
      // With the sides in order, a pair is there at most once. So a double league has it once each way round.
      expect(new Set(all.map((p) => `${p.teamA} ${p.teamB}`)).size).toBe(all.length);
      const pairs = new Map<string, number>();
      for (const p of all) {
        expect(p.teamA).not.toBe(p.teamB);
        const key = [p.teamA, p.teamB].sort().join(' ');
        pairs.set(key, (pairs.get(key) ?? 0) + 1);
      }
      expect(pairs.size).toBe((n * (n - 1)) / 2);
      expect([...pairs.values()].every((c) => c === legs)).toBe(true);

      const rounds = legs * (n % 2 ? n : n - 1);
      expect(new Set(all.map((p) => p.round))).toEqual(new Set(Array.from({ length: rounds }, (_, i) => i + 1)));
      for (let r = 1; r <= rounds; r++) {
        const playing = all.filter((p) => p.round === r).flatMap((p) => [p.teamA, p.teamB]);
        expect(new Set(playing).size).toBe(playing.length);
        expect(playing).toHaveLength(n % 2 ? n - 1 : n);
      }
    }
  });
});
