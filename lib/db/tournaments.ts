// Tournaments together with their teams.
import { roundRobin } from '../domain/fixtures';
import type { Match, Team, Tournament } from '../domain/types';
import { archive, create, get, listActive, listMatches, RecordNotFoundError, update, type NewRow } from './repo';
import { getDb } from './schema';

export const MIN_TEAMS = 2;
export const MAX_TEAMS = 32;

/** What the user types about a tournament. */
export type TournamentDetails = Pick<NewRow<'tournaments'>, 'name' | 'format' | 'startsOn' | 'endsOn' | 'ballType' | 'overs' | 'pointsWin' | 'pointsTie' | 'pointsNr'>;

/** The message is for the user. */
export class TournamentRuleError extends Error {
  override name = 'TournamentRuleError';
}

export const activeLinks = async (tournamentId: string) =>
  (await getDb().tournamentTeams.where('tournamentId').equals(tournamentId).toArray()).filter((l) => l.deletedAt === null);

/** Stores a new tournament (`id` null) or an edit, with exactly these teams: all of it, or nothing. Returns the id. */
export async function saveTournament(id: string | null, details: TournamentDetails, teamIds: string[]): Promise<string> {
  const db = getDb();
  return db.transaction('rw', [db.teams, db.tournaments, db.tournamentTeams, db.matches, db.outbox], async () => {
    const stored = id === null ? null : await get('tournaments', id);
    if (id !== null && stored?.deletedAt !== null) throw new RecordNotFoundError('tournaments', id);
    if (details.endsOn !== null && details.endsOn < details.startsOn) throw new TournamentRuleError('The end date cannot be before the start date.');
    if (new Set(teamIds).size !== teamIds.length) throw new TournamentRuleError('A team can be only once in a tournament.');
    if (teamIds.length < MIN_TEAMS || teamIds.length > MAX_TEAMS)
      throw new TournamentRuleError(`Choose ${MIN_TEAMS} to ${MAX_TEAMS} teams. Now ${teamIds.length} chosen.`);
    const links = id === null ? [] : await activeLinks(id);
    const added = teamIds.filter((t) => !links.some((l) => l.teamId === t));
    // A team that was archived after it joined can stay.
    if ((await db.teams.bulkGet(added)).some((t) => !t || t.deletedAt !== null))
      throw new TournamentRuleError('A chosen team was archived or removed. Choose the teams again.');
    if (stored && (added.length > 0 || links.length !== teamIds.length || details.format !== stored.format || details.overs !== stored.overs || details.ballType !== stored.ballType)) {
      const fixtures = await listMatches({ tournamentId: stored.id });
      if (fixtures.length > 0) throw new TournamentRuleError(`The format, teams, overs and ball type cannot change ${
        fixtures.some((m) => m.status !== 'scheduled') ? 'after a match has started.' : 'while there are fixtures. Remove the fixtures first.'}`);
    }

    const saved = id === null
      ? await create('tournaments', { ...details, groups: 1, qualifyPerGroup: null, shareId: null, shareEnabled: false })
      : await update('tournaments', id, details);
    for (const l of links) if (!teamIds.includes(l.teamId)) await archive('tournamentTeams', l.id);
    for (const teamId of added) await create('tournamentTeams', { tournamentId: saved.id, teamId, groupNo: null, seed: null });
    return saved.id;
  });
}

/**
 * A tournament with its matches and its teams by name, archived teams too. Null when it does not exist or was archived.
 * `draw` is the team ids in the order of the knockout draw, empty before the first draw.
 */
export async function loadTournament(id: string): Promise<{ tournament: Tournament; teams: Team[]; draw: string[]; matches: Match[] } | null> {
  const db = getDb();
  return db.transaction('r', db.teams, db.tournaments, db.tournamentTeams, db.matches, async () => {
    const tournament = await get('tournaments', id);
    if (!tournament || tournament.deletedAt !== null) return null;
    const links = await activeLinks(id);
    const draw = links.filter((l) => l.seed !== null).sort((a, b) => a.seed! - b.seed!).map((l) => l.teamId);
    const teams = links.map(async ({ teamId }) => {
      const team = await get('teams', teamId);
      if (!team) throw new RecordNotFoundError('teams', teamId);
      return team;
    });
    return { tournament, draw, matches: await listMatches({ tournamentId: id }), teams: (await Promise.all(teams)).sort((a, b) => a.name.localeCompare(b.name)) };
  });
}

/** A match of a tournament that is not set up yet. */
export const newFixture = ({ id, overs, ballType }: Tournament, place: Pick<NewRow<'matches'>, 'stage' | 'round' | 'bracketSlot' | 'teamA' | 'teamB'>) => create('matches', {
  ...place, overs, ballType, tournamentId: id, status: 'scheduled', groupNo: null, ground: null, startsAt: null,
  tossWinner: null, tossDecision: null, xiA: [], xiB: [], captainA: null, captainB: null, keeperA: null, keeperB: null,
  result: null, shareId: null, shareEnabled: false,
});

/** Before fixtures are made: another tab can have made them, or changed the format. */
export async function assertNoFixtures(t: Tournament, format: Tournament['format']): Promise<void> {
  if (t.format !== format) throw new TournamentRuleError('The format of this tournament has changed. Try again.');
  if ((await listMatches({ tournamentId: t.id })).length > 0) throw new TournamentRuleError('This tournament has fixtures already.');
}

/** Makes all matches of a league: all of them, or none. */
export async function makeFixtures(id: string, double: boolean): Promise<void> {
  const db = getDb();
  await db.transaction('rw', [db.teams, db.tournaments, db.tournamentTeams, db.matches, db.outbox], async () => {
    const found = await loadTournament(id);
    if (!found) throw new RecordNotFoundError('tournaments', id);
    await assertNoFixtures(found.tournament, 'league');
    for (const pairing of roundRobin(found.teams.map((t) => t.id), double)) await newFixture(found.tournament, { ...pairing, stage: 'league', bracketSlot: null });
  });
}

/** Removes all fixtures, so that they can be made again. Refused when a match has started: no score is lost. */
export async function removeFixtures(id: string): Promise<void> {
  const db = getDb();
  await db.transaction('rw', db.matches, db.outbox, async () => {
    const fixtures = await listMatches({ tournamentId: id });
    if (fixtures.some((m) => m.status !== 'scheduled')) throw new TournamentRuleError('A match has started, so the fixtures cannot be removed.');
    for (const m of fixtures) await archive('matches', m.id);
  });
}

/** Active tournaments with the number of their teams, the newest start date first. */
export async function listTournaments(): Promise<{ tournament: Tournament; teams: number }[]> {
  const [rows, links] = await Promise.all([listActive('tournaments'), listActive('tournamentTeams')]);
  return rows
    .sort((a, b) => b.startsOn.localeCompare(a.startsOn) || a.name.localeCompare(b.name))
    .map((tournament) => ({ tournament, teams: links.filter((l) => l.tournamentId === tournament.id).length }));
}
