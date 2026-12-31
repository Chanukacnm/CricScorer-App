// The finished matches of a player on this device, read each time. lib/domain/career.ts makes the record from them.
import type { CareerMatch } from '../domain/career';
import { MatchDataError } from '../domain/engine';
import type { Match, Tournament } from '../domain/types';
import { countMatches } from './pointsTable';
import { listMatches } from './repo';
import { getDb, inside } from './schema';

/** `broken` is a finished match of the player that cannot be counted, with its name. Then there is no record: it would be wrong. */
export type PlayerCareer = PlayerMatches | { broken: Match; name: string };

/** `teams` has the names. Teams and tournaments can be here without a finished match. */
export interface PlayerMatches { matches: CareerMatch[]; teams: Map<string, string>; tournaments: Tournament[] }

const uniq = (ids: (string | null)[]) => [...new Set(ids)].filter((id) => id !== null);

export async function loadCareer(playerId: string): Promise<PlayerCareer> {
  const db = getDb();
  return db.transaction('r', [db.tournaments, db.teams, db.players, db.matches, db.matchEvents, db.meta], async () => {
    const found = await inside(listMatches({ playerId })), done: CareerMatch[] = [];
    const ids = uniq(found.flatMap((m) => [m.teamA, m.teamB])), rows = await db.teams.bulkGet(ids);
    const teams = new Map(ids.flatMap((id, i) => (rows[i] ? [[id, rows[i].name] as const] : [])));
    const tournaments = (await db.tournaments.bulkGet(uniq(found.map((m) => m.tournamentId)))).filter((t) => !!t);
    const broken = await inside(countMatches(found, 'career', (m, { result, players, at }) => {
      // A walk-over, or a match that stopped before its first ball. Every ball gives a bowler figures.
      if (result.kind === 'walk_over' || (result.kind !== 'win' && result.kind !== 'tie' && players.bowl.length === 0)) return;
      if (!at || Number.isNaN(Date.parse(at))) throw new MatchDataError(m.id, null, 'its figures have no time');
      if (!teams.has(m.teamA) || !teams.has(m.teamB)) throw new MatchDataError(m.id, null, 'one of its teams was not found');
      const [team, against] = m.xiA.includes(playerId) ? [m.teamA, m.teamB] : [m.teamB, m.teamA];
      if ([...players.bat, ...players.bowl, ...players.field].some((x) => x.id === playerId && x.team !== team))
        throw new MatchDataError(m.id, null, 'the player has figures for a team they did not play for');
      if (m.tournamentId && !tournaments.some((t) => t.id === m.tournamentId)) throw new MatchDataError(m.id, null, 'its tournament was not found');
      done.push({ ...players, id: m.id, at, team, against, tournamentId: m.tournamentId, ballType: m.ballType });
    }));
    if (broken) return { broken, name: [broken.teamA, broken.teamB].map((id) => teams.get(id) ?? 'Unknown team').join(' v ') };
    return { matches: done, teams, tournaments };
  });
}
