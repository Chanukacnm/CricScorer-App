// The best players of a tournament, worked out from its finished matches each time.
import { MatchDataError } from '../domain/engine';
import { leaders, type LeaderList, type PlayerFigures, type Top } from '../domain/leaders';
import type { Match, Player } from '../domain/types';
import { countMatches } from './pointsTable';
import { getDb } from './schema';
import { loadTournament } from './tournaments';

/** `broken` is a finished match that cannot be counted. Then there are no lists: they would be wrong. */
export type Leaders = { lists: Record<LeaderList, Top>; people: Map<string, Player>; finished: number } | { broken: Match };

/** Null when the tournament does not exist or was archived. */
export async function loadLeaders(tournamentId: string): Promise<Leaders | null> {
  const db = getDb();
  return db.transaction('r', [db.tournaments, db.tournamentTeams, db.teams, db.players, db.matches, db.matchEvents, db.meta], async () => {
    const found = await loadTournament(tournamentId);
    if (!found) return null;
    const people = new Map<string, Player>(), done: PlayerFigures[] = [];
    const broken = await countMatches(found.matches, 'leaders', async (m, { players }) => {
      const stranger = [m.teamA, m.teamB].find((id) => !found.teams.some((t) => t.id === id));
      if (stranger) throw new MatchDataError(m.id, null, `team ${stranger} is not in the tournament`);
      const ids = [...new Set([...players.bat, ...players.bowl].map((x) => x.id))].filter((id) => !people.has(id));
      (await db.players.bulkGet(ids)).forEach((p, i) => {
        if (!p) throw new MatchDataError(m.id, null, `player ${ids[i]} not found`);
        people.set(p.id, p);
      });
      done.push(players);
    });
    return broken ? { broken } : { lists: leaders(done, (id) => people.get(id)!.fullName), people, finished: done.length };
  });
}
