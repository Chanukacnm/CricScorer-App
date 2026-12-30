// Groups before a knockout: who goes through, and the draw. Pure.
import type { Standing } from './standings';

export const groupName = (index: number) => `Group ${'ABCDEFGH'[index]}`;

/** The best `n` of a table: `sure` go through, and `places` of the teams in `level` that only the name puts in order. */
export function cut(rows: Standing[], n: number): { sure: string[]; level: string[]; places: number } {
  const ids = rows.map((r) => r.teamId);
  if (!rows[n]?.level) return { sure: ids.slice(0, n), level: [], places: 0 };
  let from = n, to = n + 1;
  while (rows[from].level) from--;
  while (rows[to]?.level) to++;
  return { sure: ids.slice(0, from), level: ids.slice(from, to), places: n - from };
}

/**
 * The draw from the teams of each group that go through, the best first. All winners come first, then all second
 * teams, and so on. The order inside such a part is changed when two teams of a group would meet in the first round.
 */
export function seedGroups(through: string[][]): string[] {
  const total = through.flat().length, seeds: number[] = []; // the group of each seed
  let places = 2;
  while (places < total) places *= 2;
  const fill = (left: number[]): boolean => !left.length || left.some((g) => {
    if (seeds[places - 1 - seeds.length] === g) return false; // seed s meets seed places + 1 - s
    seeds.push(g);
    if (fill(left.filter((x) => x !== g))) return true;
    seeds.pop();
    return false;
  });
  return through[0].flatMap((_, rank) => {
    const from = seeds.length;
    if (!fill(through.map((_, g) => g))) throw new Error('No draw keeps the teams of a group apart.');
    return seeds.slice(from).map((g) => through[g][rank]);
  });
}
