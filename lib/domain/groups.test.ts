// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { bracket } from './bracket';
import { cut, seedGroups } from './groups';
import type { Standing } from './standings';

/** A table: a small letter is level with the team before it. */
const table = (order: string) => [...order].map((c) => ({ teamId: c.toUpperCase(), level: c !== c.toUpperCase() }) as Standing);

describe('cut: who goes through (AC-129)', () => {
  it.each([
    // the table, the places, surely through, to choose from, how many of them
    ['ABCD', 2, 'AB', '', 0],
    ['AbCd', 2, 'AB', '', 0], // level, but not at the last place
    ['ABcD', 2, 'A', 'BC', 1],
    ['Abcd', 1, '', 'ABCD', 1],
    ['AbcD', 2, '', 'ABC', 2],
    ['ABcdE', 3, 'A', 'BCD', 2],
    ['Abc', 3, 'ABC', '', 0], // all go through
  ] as const)('%s for %i places', (order, n, sure, level, places) => {
    expect(cut(table(order), n)).toEqual({ sure: [...sure], level: [...level], places });
  });
});

describe('seedGroups (AC-25)', () => {
  const cases = [2, 3, 4, 5, 6, 7, 8].flatMap((groups) => Array.from({ length: Math.floor(32 / groups) }, (_, i) => [groups, i + 1]));
  it.each(cases)('%i groups with %i teams each: winners first, and no group meets itself in the first round', (groups, n) => {
    const through = Array.from({ length: groups }, (_, g) => Array.from({ length: n }, (_, r) => `${g}/${r}`));
    const draw = seedGroups(through);
    expect([...draw].sort()).toEqual(through.flat().sort());
    for (let r = 0; r < n; r++) expect(draw.slice(r * groups, (r + 1) * groups).every((t) => t.endsWith(`/${r}`))).toBe(true);
    expect(draw.slice(0, groups)).toEqual(through.map((g) => g[0]));
    for (const { a, b } of bracket(draw, [])[0]) {
      if (b && 'team' in a && 'team' in b) expect(a.team.split('/')[0]).not.toBe(b.team.split('/')[0]);
    }
  });

  it('2 groups with 2 teams: A1 v B2 and B1 v A2', () => {
    const [semis] = bracket(seedGroups([['A1', 'A2'], ['B1', 'B2']]), []);
    expect(semis.map((p) => [p.a, p.b])).toEqual([[{ team: 'A1' }, { team: 'B2' }], [{ team: 'B1' }, { team: 'A2' }]]);
  });
});
