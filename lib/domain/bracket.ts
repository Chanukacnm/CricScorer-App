// The bracket of a knockout, worked out from the draw and the results. Pure.
import type { Match, MatchResult } from './types';

/** A side of a match: a team, or the winner of the match with this number. */
export type Entrant = { team: string } | { from: number };
/** One place in the bracket. With `b` null, team `a` has no match in this round (a bye). */
export interface Place { round: number; slot: number; no: number; a: Entrant; b: Entrant | null; match: Match | null; winner: string | null }

/** Seeds from top to bottom of the first round, for 2, 4, 8… places: 1 v last, and the best seeds are far apart. */
export function seedOrder(places: number): number[] {
  let order = [1];
  while (order.length < places) order = order.flatMap((s) => [s, order.length * 2 + 1 - s]);
  return order;
}

/** A result without a winner. In a knockout the scorer chooses who goes through. */
export const isOpen = (r: MatchResult | null) => r?.kind === 'tie' || r?.kind === 'no_result' || r?.kind === 'abandoned';
/** Who goes to the next round. Null while there is no result, and after an open one until the scorer chooses. */
export const goesThrough = (r: MatchResult | null) => (!r ? null : 'winner' in r ? r.winner : (r.through ?? null));

export const sameTeams = (p: Place, teamA: string, teamB: string) =>
  'team' in p.a && !!p.b && 'team' in p.b && p.a.team === teamA && p.b.team === teamB;

/** The rounds, each from top to bottom. `draw` is the teams in the order of their seeds. */
export function bracket(draw: string[], matches: Match[]): Place[][] {
  if (draw.length < 2 || new Set(draw).size !== draw.length) throw new Error('The draw needs 2 or more different teams.');
  const at = new Map(matches.map((m) => [`${m.round}/${m.bracketSlot}`, m]));
  if (at.size !== matches.length) throw new Error('Two matches have the same place in the bracket.');
  let places = 2, no = 0;
  while (places < draw.length) places *= 2;
  let sides: (Entrant | null)[] = seedOrder(places).map((s) => (s <= draw.length ? { team: draw[s - 1] } : null));
  const rounds: Place[][] = [];
  while (sides.length > 1) {
    const round = rounds.length + 1;
    const list = Array.from({ length: sides.length / 2 }, (_, slot): Place => {
      // A bye is always the higher seed, but the lower one can be the first of the two.
      const [x, y] = [sides[slot * 2], sides[slot * 2 + 1]], a = (x ?? y)!, b = x && y;
      if (!b) return { round, slot, no: 0, a, b, match: null, winner: 'team' in a ? a.team : null };
      const key = `${round}/${slot}`, match = at.get(key) ?? null, place = { round, slot, no: ++no, a, b, match, winner: goesThrough(match?.result ?? null) };
      at.delete(key);
      if (match && match.status !== 'scheduled' && !sameTeams(place, match.teamA, match.teamB))
        throw new Error(`Match ${no} was not played by the teams of the bracket.`);
      if (place.winner !== null && place.winner !== match!.teamA && place.winner !== match!.teamB) throw new Error(`The winner of match ${no} did not play it.`);
      return place;
    });
    rounds.push(list);
    sides = list.map((p) => (p.winner !== null ? { team: p.winner } : { from: p.no }));
  }
  if (at.size) throw new Error('A match has no place in the bracket.');
  return rounds;
}
