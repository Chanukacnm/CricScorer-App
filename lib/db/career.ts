// The finished matches of a player on this device, read each time. lib/domain/career.ts makes the record from them.
import type { CareerMatch } from '../domain/career';
import { MatchDataError } from '../domain/engine';
import type { Match, Tournament } from '../domain/types';
import { countMatches, isPlayed } from './pointsTable';
import { listMatches } from './repo';
import { getDb, inside } from './schema';

/** `broken` is a finished match of the player that cannot be counted, with its name. Then there is no record: it would be wrong. */
export type PlayerCareer = PlayerMatches | { broken: Match; name: string };

/** `teams` has the names of all teams in the matches. `tournaments` can have one without a finished match. */
export interface PlayerMatches { matches: CareerMatch[]; teams: Map<string, string>; tournaments: Tournament[] }

const uniq = (ids: (string | null)[]) => [...new Set(ids)].filter((id) => id !== null);

export async function loadCareer(playerId: string): Promise<PlayerCareer> {
  const db = getDb();
  return db.transaction('r', [db.tournaments, db.teams, db.players, db.matches, db.matchEvents, db.meta], async () => {
    const found = await inside(listMatches({ playerId })), done: CareerMatch[] = [];
    const tournaments = (await db.tournaments.bulkGet(uniq(found.map((m) => m.tournamentId)))).filter((t) => !!t);
    const broken = await inside(countMatches(found, 'career', (m, { result, players, at }) => {
      if (!isPlayed(result)) return; // a walk-over
      if (!at) throw new MatchDataError(m.id, null, 'its figures have no time');
      const [team, against] = m.xiA.includes(playerId) ? [m.teamA, m.teamB] : [m.teamB, m.teamA];
      if ([...players.bat, ...players.bowl, ...players.field].some((x) => x.id === playerId && x.team !== team))
        throw new MatchDataError(m.id, null, 'the player has figures for a team they did not play for');
      if (m.tournamentId && !tournaments.some((t) => t.id === m.tournamentId)) throw new MatchDataError(m.id, null, 'its tournament was not found');
      done.push({ ...players, id: m.id, at, team, against, tournamentId: m.tournamentId, ballType: m.ballType });
    }));
    const ids = broken ? [broken.teamA, broken.teamB] : uniq(done.flatMap((m) => [m.team, m.against]));
    const names = (await db.teams.bulkGet(ids)).map((t) => t?.name ?? 'Unknown team');
    if (broken) return { broken, name: names.join(' v ') };
    return { matches: done, teams: new Map(ids.map((id, i) => [id, names[i]])), tournaments };
  });
}
