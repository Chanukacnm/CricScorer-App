// Makes the matches of a league.

export interface Pairing { round: number; teamA: string; teamB: string }

/**
 * Every team plays every other team once, or twice when `double`. Circle method: the first team keeps
 * its place and the others move one place each round. With an odd number of teams, one rests each round.
 */
export function roundRobin(teamIds: string[], double: boolean): Pairing[] {
  const ring: (string | null)[] = teamIds.length % 2 ? [...teamIds, null] : [...teamIds];
  const rounds = ring.length - 1, out: Pairing[] = [];
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < ring.length / 2; i++) {
      const pair = [ring[i], ring[ring.length - 1 - i]];
      // The first team never moves, so it changes sides each round.
      if (i === 0 && r % 2) pair.reverse();
      const [teamA, teamB] = pair;
      if (teamA !== null && teamB !== null) out.push({ round: r + 1, teamA, teamB });
    }
    ring.splice(1, 0, ring.pop()!);
  }
  return double ? [...out, ...out.map((p) => ({ round: p.round + rounds, teamA: p.teamB, teamB: p.teamA }))] : out;
}
