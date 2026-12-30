// The best players of a tournament, worked out from its finished matches each time.
import { MatchDataError } from '../domain/engine';
import { leaders, type LeaderList, type PlayerFigures, type Top } from '../domain/leaders';
import type { Match, Player } from '../domain/types';
import { countMatches } from './pointsTable';
import { getDb, inside } from './schema';
import { loadTournament } from './tournaments';

/** `finished` counts the matches that were played. `broken` is a finished match that cannot be counted. Then there are no lists: they would be wrong. */
export type Leaders = { lists: Record<LeaderList, Top>; people: Map<string, Player>; finished: number } | { broken: Match };

/** Null when the tournament does not exist or was archived. */
export async function loadLeaders(tournamentId: string): Promise<Leaders | null> {
  const db = getDb();
  return db.transaction('r', [db.tournaments, db.tournamentTeams, db.teams, db.players, db.matches, db.matchEvents, db.meta], async () => {
    const found = await inside(loadTournament(tournamentId));
    if (!found) return null;
    const people = new Map<string, Player>(), done: PlayerFigures[] = [];
    const broken = await inside(countMatches(found.matches, 'leaders', async (m, { players }) => {
      const stranger = [m.teamA, m.teamB].find((id) => !found.teams.some((t) => t.id === id));
      if (stranger) throw new MatchDataError(m.id, null, `team ${stranger} is not in the tournament`);
      const all = [...players.bat, ...players.bowl];
      if (all.some((x) => x.team !== m.teamA && x.team !== m.teamB)) throw new MatchDataError(m.id, null, 'a player has figures for a team that did not play');
      const ids = [...new Set(all.map((x) => x.id))].filter((id) => !people.has(id));
      if (ids.length > 0) (await db.players.bulkGet(ids)).forEach((p, i) => {
        if (!p) throw new MatchDataError(m.id, null, `player ${ids[i]} not found`);
        people.set(p.id, p);
      });
      if (all.length > 0) done.push(players); // a walk-over has none
    }));
    return broken ? { broken } : { lists: leaders(done, (id) => people.get(id)!.fullName), people, finished: done.length };
  });
}
