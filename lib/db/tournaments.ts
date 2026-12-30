// Tournaments together with their teams.
import { roundRobin } from '../domain/fixtures';
import { groupName } from '../domain/groups';
import type { Match, Team, Tournament } from '../domain/types';
import { archive, create, get, listActive, listMatches, RecordNotFoundError, update, type NewRow } from './repo';
import { getDb } from './schema';

export const MIN_TEAMS = 2;
export const MAX_TEAMS = 32;

/** What the user types about a tournament. `groups` and `qualifyPerGroup` are only for groups and a knockout. */
export type TournamentDetails = Pick<NewRow<'tournaments'>, 'name' | 'format' | 'startsOn' | 'endsOn' | 'ballType' | 'overs' | 'pointsWin' | 'pointsTie' | 'pointsNr'>
  & Partial<Pick<NewRow<'tournaments'>, 'groups' | 'qualifyPerGroup'>>;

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
    const { groups = 0, qualifyPerGroup = 0 } = details, grouped = details.format === 'groups_knockout';
    if (grouped && !(groups >= 2 && groups <= 8)) throw new TournamentRuleError('Choose 2 to 8 groups.');
    if (grouped && !(qualifyPerGroup! >= 1 && groups * qualifyPerGroup! <= teamIds.length))
      throw new TournamentRuleError('The number that goes through must be 1 or more, and all groups together cannot send more teams than there are.');
    const row = { ...details, groups: grouped ? groups : 1, qualifyPerGroup: grouped ? qualifyPerGroup : null };
    const links = id === null ? [] : await activeLinks(id);
    const added = teamIds.filter((t) => !links.some((l) => l.teamId === t));
    // A team that was archived after it joined can stay.
    if ((await db.teams.bulkGet(added)).some((t) => !t || t.deletedAt !== null))
      throw new TournamentRuleError('A chosen team was archived or removed. Choose the teams again.');
    const fixtures = stored ? await listMatches({ tournamentId: stored.id }) : [];
    if (stored && (added.length > 0 || links.length !== teamIds.length || details.format !== stored.format || row.groups !== stored.groups || row.qualifyPerGroup !== stored.qualifyPerGroup || details.overs !== stored.overs || details.ballType !== stored.ballType)) {
      if (fixtures.length > 0) throw new TournamentRuleError(`The format, groups, teams, overs and ball type cannot change ${
        fixtures.some((m) => m.status !== 'scheduled') ? 'after a match has started.' : 'while there are fixtures. Remove the fixtures first.'}`);
    }

    if (stored && grouped && fixtures.some((m) => m.stage === 'knockout') && (['pointsWin', 'pointsTie', 'pointsNr'] as const).some((k) => details[k] !== stored[k]))
      throw new TournamentRuleError('The knockout is made from the points tables. To change the points, remove the knockout first.');

    const saved = id === null
      ? await create('tournaments', { ...row, shareId: null, shareEnabled: false })
      : await update('tournaments', id, row);
    for (const l of links) if (!teamIds.includes(l.teamId)) await archive('tournamentTeams', l.id);
      else if (l.groupNo !== null && l.groupNo > (grouped ? groups : 0)) await update('tournamentTeams', l.id, { groupNo: null }); // its group is gone
    for (const teamId of added) await create('tournamentTeams', { tournamentId: saved.id, teamId, groupNo: null, seed: null });
    return saved.id;
  });
}

/**
 * A tournament with its matches and its teams by name, archived teams too. Null when it does not exist or was archived.
 * `draw` is the team ids in the order of the knockout draw, empty before the first draw.
 * `groups` is the team ids of each group by name. Without groups it is one group with every team.
 */
export async function loadTournament(id: string): Promise<{ tournament: Tournament; teams: Team[]; draw: string[]; groups: string[][]; matches: Match[] } | null> {
  const db = getDb();
  return db.transaction('r', db.teams, db.tournaments, db.tournamentTeams, db.matches, async () => {
    const tournament = await get('tournaments', id);
    if (!tournament || tournament.deletedAt !== null) return null;
    const links = await activeLinks(id);
    const draw = links.filter((l) => l.seed !== null).sort((a, b) => a.seed! - b.seed!).map((l) => l.teamId);
    const loaded = links.map(async ({ teamId }) => {
      const team = await get('teams', teamId);
      if (!team) throw new RecordNotFoundError('teams', teamId);
      return team;
    });
    const teams = (await Promise.all(loaded)).sort((a, b) => a.name.localeCompare(b.name)), groupOf = new Map(links.map((l) => [l.teamId, l.groupNo]));
    const groups = Array.from({ length: tournament.groups }, (_, i) =>
      teams.filter((t) => tournament.format !== 'groups_knockout' || groupOf.get(t.id) === i + 1).map((t) => t.id));
    return { tournament, teams, draw, groups, matches: await listMatches({ tournamentId: id }) };
  });
}

/** A match of a tournament that is not set up yet. */
export const newFixture = ({ id, overs, ballType }: Tournament, place: Pick<NewRow<'matches'>, 'stage' | 'round' | 'groupNo' | 'bracketSlot' | 'teamA' | 'teamB'>) => create('matches', {
  ...place, overs, ballType, tournamentId: id, status: 'scheduled', ground: null, startsAt: null,
  tossWinner: null, tossDecision: null, xiA: [], xiB: [], captainA: null, captainB: null, keeperA: null, keeperB: null,
  result: null, shareId: null, shareEnabled: false,
});

/** Before fixtures are made: another tab can have made them, or changed the format. */
export async function assertNoFixtures(t: Tournament, ...formats: Tournament['format'][]): Promise<void> {
  if (!formats.includes(t.format)) throw new TournamentRuleError('The format of this tournament has changed. Try again.');
  if ((await listMatches({ tournamentId: t.id })).length > 0) throw new TournamentRuleError('This tournament has fixtures already.');
}

/** Makes all matches of a league, or of all groups: all of them, or none. */
export async function makeFixtures(id: string, double: boolean): Promise<void> {
  const db = getDb();
  await db.transaction('rw', [db.teams, db.tournaments, db.tournamentTeams, db.matches, db.outbox], async () => {
    const found = await loadTournament(id);
    if (!found) throw new RecordNotFoundError('tournaments', id);
    const { tournament: t, teams, groups } = found, grouped = t.format === 'groups_knockout', least = Math.max(2, t.qualifyPerGroup ?? 0);
    await assertNoFixtures(t, 'league', 'groups_knockout');
    if (groups.flat().length !== teams.length) throw new TournamentRuleError('Choose a group for every team first.');
    for (const [i, ids] of groups.entries()) {
      if (ids.length < least) throw new TournamentRuleError(`${groupName(i)} needs ${least} teams or more. Now it has ${ids.length}.`);
      for (const pairing of roundRobin(ids, double)) await newFixture(t, { ...pairing, stage: grouped ? 'group' : 'league', groupNo: grouped ? i + 1 : null, bracketSlot: null });
    }
  });
}

/** Removes all fixtures, or only the knockout, so that they can be made again. Refused when one of them has started: no score is lost. */
export async function removeFixtures(id: string, stage?: 'knockout'): Promise<void> {
  const db = getDb();
  await db.transaction('rw', db.matches, db.outbox, async () => {
    const fixtures = (await listMatches({ tournamentId: id })).filter((m) => !stage || m.stage === stage);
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
