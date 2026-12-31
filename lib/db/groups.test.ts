import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startSuperOver, stopMatch } from '../domain/actions';
import { act, matchOf, newCup, play, setupOf, start, undo } from './__tests__/kit';
import { makeKnockout, setGroup } from './groups';
import { chooseWinner, swapTeams } from './knockout';
import { saveSetup } from './matchStore';
import { loadPointsTable } from './pointsTable';
import { archive, get, listMatches, RecordNotFoundError, update } from './repo';
import { deleteDb, getDb } from './schema';
import { loadTournament, makeFixtures, removeFixtures, saveTournament, TournamentRuleError } from './tournaments';

beforeEach(deleteDb);
afterEach(async () => { vi.restoreAllMocks(); await deleteDb(); });

const stored = async () => {
  const db = getDb();
  return Promise.all([db.tournaments.toArray(), db.tournamentTeams.toArray(), db.matches.toArray(), db.matchEvents.toArray(), db.outbox.count()]);
};
async function refused(work: () => Promise<unknown>, why: string | (new (...a: never[]) => Error)) {
  const before = await stored();
  await expect(work()).rejects.toThrow(why);
  expect(await stored()).toEqual(before);
}
const matches = async (cup: string, stage: string) =>
  (await listMatches({ tournamentId: cup })).filter((m) => m.stage === stage).sort((a, b) => a.groupNo! - b.groupNo! || a.round! - b.round! || a.bracketSlot! - b.bracketSlot!);

/** Teams by group: `sizes` [3, 2] is Ants, Bees, Cats in group A and Dogs, Eels in group B. No fixtures yet. */
async function groups(sizes: number[], qualifyPerGroup: number) {
  const k = await newCup('groups_knockout', ['Ants', 'Bees', 'Cats', 'Dogs', 'Eels', 'Foxes'].slice(0, sizes.reduce((a, b) => a + b)), { groups: sizes.length, qualifyPerGroup });
  for (const [i, no] of sizes.flatMap((n, g) => Array<number>(n).fill(g + 1)).entries()) await setGroup(k.cup, k.teams[i], no);
  return k;
}
async function withFixtures(sizes: number[], qualifyPerGroup: number) {
  const k = await groups(sizes, qualifyPerGroup);
  await makeFixtures(k.cup, false);
  return k;
}

describe('the settings (AC-125)', () => {
  it('need 2 to 8 groups and not more teams that go through than there are, and are locked by fixtures', async () => {
    const k = await groups([2, 2], 1), { tournament } = (await loadTournament(k.cup))!;
    const { name, startsOn, endsOn, ballType, overs, pointsWin, pointsTie, pointsNr } = tournament;
    const save = (groups: number, qualifyPerGroup: number, format = 'groups_knockout' as 'groups_knockout' | 'league') =>
      saveTournament(k.cup, { name, startsOn, endsOn, ballType, overs, pointsWin, pointsTie, pointsNr, format, groups, qualifyPerGroup }, k.teams);
    for (const n of [0, 1, 9, NaN]) await refused(() => save(n, 1), 'Choose 2 to 8 groups');
    for (const [g, n] of [[2, 0], [2, 3], [3, 2], [2, NaN]]) await refused(() => save(g, n), 'The number that goes through');
    await save(2, 2);
    expect(await get('tournaments', k.cup)).toMatchObject({ groups: 2, qualifyPerGroup: 2 });
    await save(2, 1);
    await makeFixtures(k.cup, false);
    for (const [g, n] of [[3, 1], [2, 2]]) await refused(() => save(g, n), 'cannot change while there are fixtures');
    await removeFixtures(k.cup);
    await save(2, 1, 'league');
    expect(await get('tournaments', k.cup)).toMatchObject({ format: 'league', groups: 1, qualifyPerGroup: null });
    await save(2, 1);
    expect((await loadTournament(k.cup))!.groups).toEqual([[], []]);
  });

  it('a team of a removed group has no group, also when there are more groups again', async () => {
    const k = await groups([2, 2, 2], 1), { tournament: t } = (await loadTournament(k.cup))!, [a, b, c, d] = k.teams;
    const { name, startsOn, endsOn, ballType, overs, pointsWin, pointsTie, pointsNr, format } = t;
    for (const n of [2, 3]) await saveTournament(k.cup, { name, startsOn, endsOn, ballType, overs, pointsWin, pointsTie, pointsNr, format, groups: n, qualifyPerGroup: 1 }, k.teams);
    expect((await loadTournament(k.cup))!.groups).toEqual([[a, b], [c, d], []]);
  });

  it('the points can change until the knockout is made from them (SR-34)', async () => {
    const k = await withFixtures([2, 2], 1), { tournament: t } = (await loadTournament(k.cup))!, [a, , c] = k.teams;
    const { name, startsOn, endsOn, ballType, overs, pointsWin, pointsTie, pointsNr, format, groups: n, qualifyPerGroup } = t;
    const old = { name, startsOn, endsOn, ballType, overs, pointsWin, pointsTie, pointsNr, format, groups: n, qualifyPerGroup };
    await saveTournament(k.cup, { ...old, pointsWin: 4 }, k.teams);
    await saveTournament(k.cup, old, k.teams);
    await makeKnockout(k.cup, [a, c]);
    for (const patch of [{ pointsWin: 5 }, { pointsTie: 5 }, { pointsNr: 5 }]) await refused(() => saveTournament(k.cup, { ...old, ...patch }, k.teams), 'To change the points, remove the knockout first');
    await saveTournament(k.cup, { ...old, name: 'New name' }, k.teams);
    await removeFixtures(k.cup, 'knockout');
    await saveTournament(k.cup, { ...old, pointsWin: 5 }, k.teams);
  });
});

describe('the groups and their fixtures (AC-126, AC-127)', () => {
  it('every pair of a group plays once or twice, and nobody plays another group', async () => {
    const k = await groups([3, 2], 1), [a, b, c, d, e] = k.teams;
    expect((await loadTournament(k.cup))!.groups).toEqual([[a, b, c], [d, e]]);
    const pairs = async () => (await matches(k.cup, 'group')).map((m) => `${m.groupNo}${[m.teamA, m.teamB].map((t) => k.teams.indexOf(t)).sort().join('')}`).sort();
    await makeFixtures(k.cup, false);
    expect(await pairs()).toEqual(['101', '102', '112', '234']);
    await removeFixtures(k.cup);
    await makeFixtures(k.cup, true);
    expect(await pairs()).toEqual(['101', '101', '102', '102', '112', '112', '234', '234']);
  });

  it('are refused while a team has no group or a group is too small', async () => {
    const k = await groups([3, 2], 2), [a, , , d] = k.teams;
    await setGroup(k.cup, a, null);
    await refused(() => makeFixtures(k.cup, false), 'Choose a group for every team');
    await setGroup(k.cup, a, 1);
    await setGroup(k.cup, d, 1);
    await refused(() => makeFixtures(k.cup, false), 'Group B needs 2 teams or more. Now it has 1.');
    const three = await newCup('groups_knockout', ['Gulls', 'Hawks', 'Ibis', 'Jays', 'Kites', 'Larks'], { groups: 2, qualifyPerGroup: 3 });
    for (const [i, t] of three.teams.entries()) await setGroup(three.cup, t, i < 4 ? 1 : 2);
    await refused(() => makeFixtures(three.cup, false), 'Group B needs 3 teams or more. Now it has 2.');
  });

  it('a team changes its group only before the fixtures, and only to a group that exists', async () => {
    const k = await groups([2, 2], 1), [a] = k.teams;
    await refused(() => setGroup(k.cup, a, 3), 'The number of groups has changed');
    await refused(() => setGroup(k.cup, crypto.randomUUID(), 1), RecordNotFoundError);
    await makeFixtures(k.cup, false);
    await refused(() => setGroup(k.cup, a, 2), 'has fixtures already');
    const l = await newCup('league', ['Gulls', 'Hawks']);
    await refused(() => setGroup(l.cup, l.teams[0], 1), 'The format of this tournament has changed');
    await removeFixtures(k.cup);
    await archive('tournaments', k.cup);
    await refused(() => setGroup(k.cup, a, 2), RecordNotFoundError);
  });

  it('a fixture changes only to teams of its group (SR-34)', async () => {
    const k = await withFixtures([3, 2], 1), [a, b, c, d] = k.teams, m = await matchOf(k.cup, a, b);
    await refused(() => saveSetup(m.id, { ...setupOf(m), teamA: a, teamB: d }, 'scheduled'), 'Both teams must be in the group');
    await saveSetup(m.id, { ...setupOf(m), teamA: a, teamB: c }, 'scheduled');
    expect(await get('matches', m.id)).toMatchObject({ teamB: c, groupNo: 1, stage: 'group' });
  });
});

describe('the knockout from the tables (AC-128, AC-129, AC-130, SR-34)', () => {
  it('refuses a super over of a tied group match while there is a knockout, and no knockout while one is played (AC-151)', async () => {
    const k = await withFixtures([2, 2], 1), [a, b, c, d] = k.teams, id = await play(k, a, b, 6);
    await play(k, c, d);
    await act(id, startSuperOver);
    await refused(() => makeKnockout(k.cup, [a]), 'A group match is in progress');
    await undo(id);
    await makeKnockout(k.cup, [a]);
    await refused(() => act(id, startSuperOver), 'remove the knockout first');
    expect(await get('matches', id)).toMatchObject({ status: 'completed', result: { kind: 'tie' } });
  });

  it('locks a stopped group match too (AC-146)', async () => {
    const k = await withFixtures([2, 2], 1), [a, b, c, d] = k.teams, id = await start(k, a, b);
    await act(id, (s) => stopMatch(s, 'no_result', 'Rain'));
    await play(k, c, d);
    await makeKnockout(k.cup, [a]); // Ants and Bees are level
    await refused(() => undo(id), 'remove the knockout first');
  });

  it('takes the best of each group, keeps the tables, and locks the group results until it is removed', async () => {
    const k = await withFixtures([2, 2], 2), [a, b, c, d] = k.teams;
    const first = await play(k, a, b), second = await play(k, c, d, 4); // Bees win group A, Cats win group B
    const table = (await loadPointsTable(k.cup))!;
    expect(table).toMatchObject({ finished: 2, groups: [[{ teamId: b, pts: 3 }, { teamId: a, pts: 0 }], [{ teamId: c, pts: 3 }, { teamId: d, pts: 0 }]] });
    await makeKnockout(k.cup, []);
    expect((await loadTournament(k.cup))!.draw).toEqual([b, c, a, d]);
    const semis = await matches(k.cup, 'knockout');
    expect(semis.map((m) => [m.round, m.groupNo, m.teamA, m.teamB])).toEqual([[1, null, b, d], [1, null, c, a]]);
    await refused(() => makeKnockout(k.cup, []), 'has its knockout already');
    await refused(() => undo(first), 'remove the knockout first');

    // Swap works here too, and so does the way to the final. The tables stay.
    await swapTeams(k.cup, [b, c, a, d], a, d);
    await chooseWinner((await matches(k.cup, 'knockout'))[0].id, b);
    await refused(() => removeFixtures(k.cup, 'knockout'), 'A match has started');
    await chooseWinner((await matches(k.cup, 'knockout'))[1].id, c);
    expect((await matches(k.cup, 'knockout')).map((m) => [m.round, m.teamA, m.teamB])).toEqual([[1, b, a], [1, c, d], [2, b, c]]);
    expect(await loadPointsTable(k.cup)).toEqual(table);

    for (const m of (await matches(k.cup, 'knockout')).slice(0, 2)) await chooseWinner(m.id, null);
    await removeFixtures(k.cup, 'knockout');
    expect(await matches(k.cup, 'knockout')).toEqual([]);
    expect(await matches(k.cup, 'group')).toHaveLength(2);
    await undo(second);
    await refused(() => makeKnockout(k.cup, []), 'A group match is in progress');
  });

  it('asks for level teams, and takes only a full answer', async () => {
    // Nothing is played, so every team is level. The matches do not count.
    const k = await withFixtures([3, 2], 1), [a, b, c, d, e] = k.teams;
    for (const wrong of [[], [a], [a, b, d], [a, d, e], [a, d, crypto.randomUUID()], [a, a, d]]) await refused(() => makeKnockout(k.cup, wrong), 'Choose who goes through');
    await play(k, d, e);
    await refused(() => makeKnockout(k.cup, [c, d]), 'Choose who goes through'); // Eels won group B: there is no question any more
    await makeKnockout(k.cup, [c]);
    expect((await matches(k.cup, 'knockout')).map((m) => [m.teamA, m.teamB])).toEqual([[c, e]]);
    // The group match that was not played cannot start now.
    await refused(() => start(k, a, b), 'remove the knockout first');
    await removeFixtures(k.cup, 'knockout');
    await start(k, a, b);
    await refused(() => makeKnockout(k.cup, [c]), 'A group match is in progress');
  });

  it('an old draw is forgotten when it is made again', async () => {
    const k = await withFixtures([2, 2], 1), [a, b, c, d] = k.teams;
    await makeKnockout(k.cup, [a, c]);
    await removeFixtures(k.cup, 'knockout');
    await makeKnockout(k.cup, [b, d]);
    expect((await loadTournament(k.cup))!.draw).toEqual([b, d]);
  });

  it('is refused for a broken table, other formats and before the fixtures, and is stored all or nothing', async () => {
    const k = await groups([2, 2], 1), [a, b, c, d] = k.teams;
    await refused(() => makeKnockout(k.cup, [a, c]), TournamentRuleError);
    await makeFixtures(k.cup, false);
    const fail = () => { throw new Error('disk full'); };
    getDb().matches.hook('creating', fail);
    await refused(() => makeKnockout(k.cup, [a, c]), 'disk full');
    getDb().matches.hook('creating').unsubscribe(fail);
    const id = await play(k, a, b);
    await update('matches', id, { result: null });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await refused(() => makeKnockout(k.cup, [c]), 'The record of one match is broken');
    await archive('tournaments', k.cup);
    await refused(() => makeKnockout(k.cup, [d]), RecordNotFoundError);
    const l = await newCup('league', ['Gulls', 'Hawks']);
    await makeFixtures(l.cup, false);
    await refused(() => makeKnockout(l.cup, []), TournamentRuleError);
  });
});
