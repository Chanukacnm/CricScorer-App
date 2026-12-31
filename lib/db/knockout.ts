// The matches of a knockout: the draw, and the winners who move on.
import { bracket, isOpen, sameTeams } from '../domain/bracket';
import type { Match } from '../domain/types';
import { get, listMatches, RecordNotFoundError, update } from './repo';
import { getDb } from './schema';
import { activeLinks, assertNoFixtures, loadTournament, newFixture, TournamentRuleError } from './tournaments';

const tables = () => {
  const db = getDb();
  return [db.teams, db.tournaments, db.tournamentTeams, db.matches, db.outbox];
};

/** Null when the tournament was archived. */
async function read(id: string) {
  const found = await loadTournament(id);
  if (!found) return null;
  const matches = found.matches.filter((m) => m.stage === 'knockout'); // there can be group matches too
  return { ...found, matches, places: bracket(found.draw, matches).flat() };
}

/**
 * Makes every match whose two teams are known, and puts the right teams in a match that has not started.
 * A match that lost a team by Undo stays as it is, with its date, until there is a result again.
 */
export async function fillBracket(id: string): Promise<void> {
  const found = await read(id);
  if (!found) return;
  for (const p of found.places) {
    const { round, slot, a, b, match: m } = p;
    if (!b || !('team' in a && 'team' in b)) continue;
    const teams = { teamA: a.team, teamB: b.team };
    if (!m) await newFixture(found.tournament, { ...teams, stage: 'knockout', round, groupNo: null, bracketSlot: slot });
    // The players and the toss were for the old teams.
    else if (!sameTeams(p, m.teamA, m.teamB)) await update('matches', m.id, {
      ...teams, tossWinner: null, tossDecision: null, xiA: [], xiB: [], captainA: null, captainB: null, keeperA: null, keeperB: null,
    });
  }
}

/** The knockout comes from the tables of the groups, so the group results are locked while there is one. */
async function assertGroupsOpen(tournamentId: string): Promise<void> {
  if ((await listMatches({ tournamentId })).some((m) => m.stage === 'knockout')) throw new TournamentRuleError('The knockout is made from the group results. To change the group matches, remove the knockout first.');
}

/** A result can change only while the winner has not started the next match, and before the knockout is made from the groups. */
export async function assertCanChange({ tournamentId, stage, round, bracketSlot }: Match): Promise<void> {
  if (tournamentId === null || stage === null || stage === 'league') return;
  if (stage === 'group') return assertGroupsOpen(tournamentId);
  const next = (await listMatches({ tournamentId })).find((m) => m.round === round! + 1 && m.bracketSlot === bracketSlot! >> 1);
  if (next && next.status !== 'scheduled') throw new TournamentRuleError('The next match of the winner has started or has a result, so this result cannot change.');
}

/** A knockout match can start when both teams come from the draw or a decided match. */
export async function assertReady(match: Match): Promise<void> {
  if (match.stage === 'group') await assertGroupsOpen(match.tournamentId!);
  if (match.stage !== 'knockout') return;
  const place = (await read(match.tournamentId!))?.places.find((p) => p.match?.id === match.id);
  if (!place || !sameTeams(place, match.teamA, match.teamB)) throw new TournamentRuleError('An earlier match has no result now, so the teams of this match are not decided yet.');
}

/** Stores the draw and makes the first matches: all of it, or nothing. `teamIds` is every team once, seed 1 first. */
export async function makeDraw(id: string, teamIds: string[]): Promise<void> {
  await getDb().transaction('rw', tables(), async () => {
    const found = await loadTournament(id);
    if (!found) throw new RecordNotFoundError('tournaments', id);
    await assertNoFixtures(found.tournament, 'knockout');
    const links = await activeLinks(id);
    if (teamIds.length !== links.length || !links.every((l) => teamIds.includes(l.teamId))) throw new TournamentRuleError('The teams of this tournament have changed. Try again.');
    for (const l of links) await update('tournamentTeams', l.id, { seed: teamIds.indexOf(l.teamId) + 1 });
    await fillBracket(id);
  });
}

/** Two teams change places in the draw that the user saw, until the first match starts. Dates and grounds stay with the matches. */
export async function swapTeams(id: string, seen: string[], one: string, two: string): Promise<void> {
  await getDb().transaction('rw', tables(), async () => {
    const found = await loadTournament(id);
    if (!found) throw new RecordNotFoundError('tournaments', id);
    const { draw } = found, matches = found.matches.filter((m) => m.stage === 'knockout');
    if (!matches.length || draw.join() !== seen.join()) throw new TournamentRuleError('The draw has changed. Look at it and choose again.');
    if (one === two || !draw.includes(one) || !draw.includes(two)) throw new TournamentRuleError('Choose two different teams of the draw.');
    if (matches.some((m) => m.status !== 'scheduled')) throw new TournamentRuleError('A match has started or has a result, so the draw cannot change.');
    // By the bracket, because a match that waits after Undo can hold old teams.
    if (bracket(draw, matches).flat().some((p) => sameTeams(p, one, two) || sameTeams(p, two, one))) throw new TournamentRuleError('These two teams play each other already.');
    for (const l of await activeLinks(id)) {
      const other = l.teamId === one ? two : l.teamId === two ? one : null;
      if (other !== null) await update('tournamentTeams', l.id, { seed: draw.indexOf(other) + 1 });
    }
    await fillBracket(id);
  });
}

/** The scorer sends a team through: by walk-over before the start, or after a tie or a no result. Null takes that back. */
export async function chooseWinner(matchId: string, teamId: string | null): Promise<void> {
  await getDb().transaction('rw', tables(), async () => {
    const match = await get('matches', matchId);
    if (!match || match.deletedAt !== null || match.stage !== 'knockout') throw new RecordNotFoundError('matches', matchId);
    if (teamId !== null && teamId !== match.teamA && teamId !== match.teamB) throw new TournamentRuleError('Choose one of the two teams of the match.');
    await assertCanChange(match);
    const { result } = match;
    if (result && isOpen(result) && !('winner' in result)) {
      const { through: _, ...open } = result;
      await update('matches', matchId, { result: teamId === null ? open : { ...open, through: teamId } });
    } else if (result?.kind === 'walk_over' && teamId === null) await update('matches', matchId, { status: 'scheduled', result: null });
    else if (match.status === 'scheduled' && teamId !== null) {
      await assertReady(match);
      const team = await get('teams', teamId);
      if (!team) throw new RecordNotFoundError('teams', teamId);
      await update('matches', matchId, { status: 'completed', result: { kind: 'walk_over', winner: teamId, reason: `${team.name} won by walk-over` } });
    } else throw new TournamentRuleError('This match has started or has a result already.');
    await fillBracket(match.tournamentId!);
  });
}
