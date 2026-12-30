// The career record of a player, worked out from the finished matches on this device each time.
import { career, type Career } from '../domain/career';
import { MatchDataError } from '../domain/engine';
import type { PlayerFigures } from '../domain/leaders';
import type { Match } from '../domain/types';
import { countMatches, isPlayed } from './pointsTable';
import { listMatches } from './repo';
import { getDb, inside } from './schema';

/** `broken` is a finished match of the player that cannot be counted, with its name. Then there is no record: it would be wrong. */
export type PlayerCareer = Career | { broken: Match; name: string };

export async function loadCareer(playerId: string): Promise<PlayerCareer> {
  const db = getDb();
  return db.transaction('r', [db.teams, db.players, db.matches, db.matchEvents, db.meta], async () => {
    const done: PlayerFigures[] = [];
    const broken = await inside(countMatches(await inside(listMatches({ playerId })), 'career', (m, { result, players }) => {
      if (!isPlayed(result)) return; // a walk-over
      const team = m.xiA.includes(playerId) ? m.teamA : m.teamB;
      if ([...players.bat, ...players.bowl, ...players.field].some((x) => x.id === playerId && x.team !== team))
        throw new MatchDataError(m.id, null, 'the player has figures for a team they did not play for');
      done.push(players);
    }));
    if (!broken) return career(playerId, done);
    const teams = await db.teams.bulkGet([broken.teamA, broken.teamB]);
    return { broken, name: teams.map((t) => t?.name ?? 'Unknown team').join(' v ') };
  });
}
