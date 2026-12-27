// Tournaments together with their teams.
import type { Team, Tournament } from '../domain/types';
import { archive, create, get, listActive, RecordNotFoundError, update, type NewRow } from './repo';
import { getDb } from './schema';

export const MIN_TEAMS = 2;
export const MAX_TEAMS = 32;

/** What the user types about a tournament. */
export type TournamentDetails = Pick<NewRow<'tournaments'>, 'name' | 'startsOn' | 'endsOn' | 'ballType' | 'overs' | 'pointsWin' | 'pointsTie' | 'pointsNr'>;

/** The message is for the user. */
export class TournamentRuleError extends Error {
  override name = 'TournamentRuleError';
}

const activeLinks = async (tournamentId: string) =>
  (await getDb().tournamentTeams.where('tournamentId').equals(tournamentId).toArray()).filter((l) => l.deletedAt === null);

/** Stores a new tournament (`id` null) or an edit, with exactly these teams: all of it, or nothing. Returns the id. */
export async function saveTournament(id: string | null, details: TournamentDetails, teamIds: string[]): Promise<string> {
  const db = getDb();
  return db.transaction('rw', db.teams, db.tournaments, db.tournamentTeams, db.outbox, async () => {
    if (id !== null && (await get('tournaments', id))?.deletedAt !== null) throw new RecordNotFoundError('tournaments', id);
    if (details.endsOn !== null && details.endsOn < details.startsOn) throw new TournamentRuleError('The end date cannot be before the start date.');
    if (new Set(teamIds).size !== teamIds.length) throw new TournamentRuleError('A team can be only once in a tournament.');
    if (teamIds.length < MIN_TEAMS || teamIds.length > MAX_TEAMS)
      throw new TournamentRuleError(`Choose ${MIN_TEAMS} to ${MAX_TEAMS} teams. Now ${teamIds.length} chosen.`);
    const links = id === null ? [] : await activeLinks(id);
    const added = teamIds.filter((t) => !links.some((l) => l.teamId === t));
    // A team that was archived after it joined can stay.
    if ((await db.teams.bulkGet(added)).some((t) => !t || t.deletedAt !== null))
      throw new TournamentRuleError('A chosen team was archived or removed. Choose the teams again.');

    const saved = id === null
      ? await create('tournaments', { ...details, format: 'league', groups: 1, qualifyPerGroup: null, shareId: null, shareEnabled: false })
      : await update('tournaments', id, details);
    for (const l of links) if (!teamIds.includes(l.teamId)) await archive('tournamentTeams', l.id);
    for (const teamId of added) await create('tournamentTeams', { tournamentId: saved.id, teamId, groupNo: null, seed: null });
    return saved.id;
  });
}

/** A tournament and its teams by name, archived teams too. Null when it does not exist or was archived. */
export async function loadTournament(id: string): Promise<{ tournament: Tournament; teams: Team[] } | null> {
  const db = getDb();
  return db.transaction('r', db.teams, db.tournaments, db.tournamentTeams, async () => {
    const tournament = await get('tournaments', id);
    if (!tournament || tournament.deletedAt !== null) return null;
    const teams = (await activeLinks(id)).map(async ({ teamId }) => {
      const team = await get('teams', teamId);
      if (!team) throw new RecordNotFoundError('teams', teamId);
      return team;
    });
    return { tournament, teams: (await Promise.all(teams)).sort((a, b) => a.name.localeCompare(b.name)) };
  });
}

/** Active tournaments with the number of their teams, the newest start date first. */
export async function listTournaments(): Promise<{ tournament: Tournament; teams: number }[]> {
  const [rows, links] = await Promise.all([listActive('tournaments'), listActive('tournamentTeams')]);
  return rows
    .sort((a, b) => b.startsOn.localeCompare(a.startsOn) || a.name.localeCompare(b.name))
    .map((tournament) => ({ tournament, teams: links.filter((l) => l.tournamentId === tournament.id).length }));
}
