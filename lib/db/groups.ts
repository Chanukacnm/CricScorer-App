// Groups before a knockout: the group of each team, and the knockout from the tables.
import { cut, seedGroups } from '../domain/groups';
import { fillBracket } from './knockout';
import { loadPointsTable } from './pointsTable';
import { get, RecordNotFoundError, update } from './repo';
import { getDb } from './schema';
import { activeLinks, assertNoFixtures, loadTournament, TournamentRuleError } from './tournaments';

/** Puts a team in a group (1 to 8), or in none, until there are fixtures. */
export async function setGroup(id: string, teamId: string, groupNo: number | null): Promise<void> {
  const db = getDb();
  await db.transaction('rw', db.tournaments, db.tournamentTeams, db.matches, db.outbox, async () => {
    const t = await get('tournaments', id), link = (await activeLinks(id)).find((l) => l.teamId === teamId);
    if (!t || t.deletedAt !== null || !link) throw new RecordNotFoundError('tournaments', id);
    await assertNoFixtures(t, 'groups_knockout');
    if (groupNo !== null && groupNo > t.groups) throw new TournamentRuleError('The number of groups has changed. Choose again.');
    await update('tournamentTeams', link.id, { groupNo });
  });
}

/** Makes the knockout from the tables: all of it, or nothing. `chosen` is the answer of the scorer for level teams. */
export async function makeKnockout(id: string, chosen: string[]): Promise<void> {
  const db = getDb();
  await db.transaction('rw', [db.teams, db.players, db.tournaments, db.tournamentTeams, db.matches, db.matchEvents, db.meta, db.outbox], async () => {
    const found = await loadTournament(id), table = await loadPointsTable(id);
    if (!found || !table) throw new RecordNotFoundError('tournaments', id);
    const { tournament: { format, qualifyPerGroup }, matches } = found;
    if (format !== 'groups_knockout' || !matches.length) throw new TournamentRuleError('The groups of this tournament have changed. Try again.');
    if (qualifyPerGroup === null) throw new Error(`Tournament ${id} has groups but no qualifyPerGroup`);
    if (matches.some((m) => m.stage === 'knockout')) throw new TournamentRuleError('This tournament has its knockout already.');
    if (matches.some((m) => m.status === 'live')) throw new TournamentRuleError('A group match is in progress. Finish it first.');
    if ('broken' in table) throw new TournamentRuleError('The record of one match is broken, so the tables cannot be used.');
    const cuts = table.groups.map((rows) => cut(rows, qualifyPerGroup)), picks = cuts.map((c) => c.level.filter((t) => chosen.includes(t)));
    if (cuts.some((c, i) => c.places !== picks[i].length) || picks.flat().length !== chosen.length)
      throw new TournamentRuleError('Choose who goes through from the level teams.');
    const draw = seedGroups(cuts.map((c, i) => [...c.sure, ...picks[i]]));
    for (const l of await activeLinks(id)) await update('tournamentTeams', l.id, { seed: draw.includes(l.teamId) ? draw.indexOf(l.teamId) + 1 : null });
    await fillBracket(id);
  });
}
