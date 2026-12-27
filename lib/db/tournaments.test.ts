import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { archive, create, RecordNotFoundError, RowValidationError } from './repo';
import { deleteDb, getDb } from './schema';
import { listTournaments, loadTournament, saveTournament, TournamentRuleError, type TournamentDetails } from './tournaments';

const cup: TournamentDetails = {
  name: 'Club Cup', startsOn: '2027-01-10', endsOn: '2027-01-20', ballType: 'tennis', overs: 10, pointsWin: 2, pointsTie: 1, pointsNr: 1,
};
const makeTeams = async (n: number) => {
  const ids: string[] = [];
  for (let i = 0; i < n; i++) ids.push((await create('teams', { name: `Team ${String(i).padStart(2, '0')}`, shortName: 'TM', colour: '#112233', logoPath: null })).id);
  return ids;
};
const names = async (id: string) => (await loadTournament(id))?.teams.map((t) => t.name);
/** Everything stored, to prove that a refused save writes nothing. */
const stored = async () => {
  const db = getDb();
  return { t: await db.tournaments.toArray(), l: await db.tournamentTeams.toArray(), outbox: await db.outbox.count() };
};

beforeEach(deleteDb);
afterEach(deleteDb);

describe('tournaments', () => {
  it('stores a league with its teams', async () => {
    const teams = await makeTeams(3);
    const id = await saveTournament(null, cup, teams);
    expect((await loadTournament(id))?.tournament).toMatchObject({ ...cup, format: 'league', groups: 1, qualifyPerGroup: null });
    expect(await names(id)).toEqual(['Team 00', 'Team 01', 'Team 02']);
  });

  it('an edit changes details, adds a team, takes one out, and can bring it back once', async () => {
    const [a, b, c] = await makeTeams(3);
    const id = await saveTournament(null, cup, [a, b]);
    await saveTournament(id, { ...cup, name: 'New Name', endsOn: null }, [b, c]);
    expect((await loadTournament(id))?.tournament).toMatchObject({ name: 'New Name', endsOn: null, overs: 10 });
    expect(await names(id)).toEqual(['Team 01', 'Team 02']);
    await saveTournament(id, cup, [a, b, c]);
    expect(await names(id)).toEqual(['Team 00', 'Team 01', 'Team 02']);
  });

  it('a team archived after it joined can stay, but an archived team cannot be added (AC-106)', async () => {
    const [a, b, c] = await makeTeams(3);
    const id = await saveTournament(null, cup, [a, b]);
    await archive('teams', a);
    await saveTournament(id, { ...cup, overs: 5 }, [a, b]);
    expect(await names(id)).toEqual(['Team 00', 'Team 01']);
    await archive('teams', c);
    const before = await stored();
    await expect(saveTournament(id, cup, [a, b, c])).rejects.toThrow(TournamentRuleError);
    await expect(saveTournament(null, cup, [b, c])).rejects.toThrow(TournamentRuleError);
    expect(await stored()).toEqual(before);
  });

  it('lists the newest start date first, without archived tournaments and removed teams', async () => {
    const [a, b, c] = await makeTeams(3);
    const old = await saveTournament(null, { ...cup, name: 'Old', startsOn: '2026-01-01' }, [a, b, c]);
    await saveTournament(null, { ...cup, name: 'New' }, [a, b]);
    const gone = await saveTournament(null, { ...cup, name: 'Gone' }, [a, b]);
    await saveTournament(old, { ...cup, name: 'Old', startsOn: '2026-01-01' }, [a, b]);
    await archive('tournaments', gone);
    expect((await listTournaments()).map((x) => [x.tournament.name, x.teams])).toEqual([['New', 2], ['Old', 2]]);
    expect(await loadTournament(gone)).toBeNull();
  });
});

describe('SR-29: a refused save writes nothing', () => {
  it.each<[string, Partial<TournamentDetails>, (t: string[]) => string[], new (...a: never[]) => Error]>([
    ['an end before the start', { endsOn: '2027-01-09' }, (t) => t.slice(0, 2), TournamentRuleError],
    ['one team', {}, (t) => t.slice(0, 1), TournamentRuleError],
    ['33 teams', {}, (t) => t, TournamentRuleError],
    ['a team twice', {}, (t) => [t[0], t[1], t[0]], TournamentRuleError],
    ['an unknown team', {}, (t) => [t[0], crypto.randomUUID()], TournamentRuleError],
    ['a short name', { name: 'X' }, (t) => t.slice(0, 2), RowValidationError],
    ['51 overs', { overs: 51 }, (t) => t.slice(0, 2), RowValidationError],
    ['points that are not a number', { pointsWin: Number.NaN }, (t) => t.slice(0, 2), RowValidationError],
    ['a bad date', { startsOn: '', endsOn: null }, (t) => t.slice(0, 2), RowValidationError],
  ])('%s, new and on an edit', async (_, wrong, pick, error) => {
    const teams = await makeTeams(33);
    const id = await saveTournament(null, cup, teams.slice(0, 32));
    const before = await stored();
    await expect(saveTournament(null, { ...cup, ...wrong }, pick(teams))).rejects.toThrow(error);
    await expect(saveTournament(id, { ...cup, ...wrong }, pick(teams))).rejects.toThrow(error);
    expect(await stored()).toEqual(before);
  });

  it('a write that fails in the middle leaves nothing behind', async () => {
    const [a, b, c] = await makeTeams(3);
    const id = await saveTournament(null, cup, [a, b]);
    const before = await stored();
    let writes = 0;
    getDb().tournamentTeams.hook('creating', () => { writes++; throw new Error('disk full'); });
    await expect(saveTournament(id, { ...cup, name: 'New Name' }, [b, c])).rejects.toThrow('disk full');
    await expect(saveTournament(null, cup, [a, b])).rejects.toThrow('disk full');
    expect(writes).toBe(2);
    expect(await stored()).toEqual(before);
  });

  it('an archived or unknown tournament', async () => {
    const teams = await makeTeams(2);
    const id = await saveTournament(null, cup, teams);
    await archive('tournaments', id);
    const before = await stored();
    await expect(saveTournament(id, cup, teams)).rejects.toThrow(RecordNotFoundError);
    await expect(saveTournament(crypto.randomUUID(), cup, teams)).rejects.toThrow(RecordNotFoundError);
    expect(await stored()).toEqual(before);
  });
});
