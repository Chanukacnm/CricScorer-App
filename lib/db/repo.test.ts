import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlayerNamesError } from '../domain/playerNames';
import { closeDb, deleteDb, getDb, StorageUnavailableError } from './schema';
import {
  addPlayers,
  addToSquad,
  appendEvent,
  archive,
  create,
  DuplicateTeamNameError,
  get,
  listEvents,
  listSquad,
  RecordNotFoundError,
  RowValidationError,
  searchPlayers,
  searchTeams,
  undoLastEvent,
  update,
  type NewRow,
} from './repo';

const team = (name: string, shortName: string): NewRow<'teams'> => ({
  name,
  shortName,
  colour: '#1e88e5',
  logoPath: null,
});

const player = (fullName: string): NewRow<'players'> => ({
  fullName,
  shortName: null,
  role: 'batter',
  batHand: 'right',
  bowlStyle: 'none',
  jersey: 7,
  photoPath: null,
});

const match = (teamA: string, teamB: string): NewRow<'matches'> => ({
  tournamentId: null,
  stage: null,
  round: null,
  groupNo: null,
  bracketSlot: null,
  teamA,
  teamB,
  overs: 20,
  ballType: 'tennis',
  ground: null,
  startsAt: '2026-12-20T10:00:00.000Z',
  tossWinner: null,
  tossDecision: null,
  xiA: [],
  xiB: [],
  captainA: null,
  captainB: null,
  keeperA: null,
  keeperB: null,
  status: 'live',
  result: null,
  shareId: null,
  shareEnabled: false,
});

const tournament: NewRow<'tournaments'> = {
  name: 'Club Cup',
  startsOn: '2027-01-10',
  endsOn: null,
  ballType: 'tennis',
  overs: 10,
  format: 'league',
  groups: 1,
  qualifyPerGroup: null,
  pointsWin: 2,
  pointsTie: 1,
  pointsNr: 1,
  shareId: null,
  shareEnabled: false,
};

/** Closes the connection and opens a new one, like a page reload. */
const reload = () => closeDb();
const outboxCount = () => getDb().outbox.count();

beforeEach(async () => {
  await deleteDb();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AC-1: write then read back after reload', () => {
  it('stores every kind and reads it back from a fresh connection', async () => {
    const a = await create('teams', team('Lions', 'LIO'));
    const b = await create('teams', team('Tigers', 'TIG'));
    const p1 = await create('players', player('Kumar Sangakkara'));
    const p2 = await create('players', player('Mahela Jayawardene'));
    const link = await addToSquad(a.id, p1.id);
    const m = await create('matches', match(a.id, b.id));
    const ev = await appendEvent(m.id, {
      innings: 1,
      kind: 'ball',
      payload: { runs: 4, extra: 'none', boundary: true, striker: p1.id, nonStriker: p2.id, bowler: p2.id },
    });
    const t = await create('tournaments', tournament);

    reload();

    expect(await get('teams', a.id)).toEqual(a);
    expect(await get('players', p1.id)).toEqual(p1);
    expect(await get('squadMembers', link.id)).toEqual(link);
    expect(await get('matches', m.id)).toEqual(m);
    expect(await get('matchEvents', ev.id)).toEqual(ev);
    expect(await get('tournaments', t.id)).toEqual(t);

    expect(a).toMatchObject({ ownerId: null, deletedAt: null, rev: 1 });
    expect(ev.seq).toBe(0);
    expect((await listSquad(a.id)).map((e) => e.player.id)).toEqual([p1.id]);
  });
});

describe('validation', () => {
  it('an invalid row writes nothing and adds no outbox entry', async () => {
    await expect(create('teams', team('Lions', 'lions'))).rejects.toThrow(RowValidationError);
    await expect(create('players', { ...player('Ab'), role: 'captain' } as never)).rejects.toThrow(/role/);
    expect(await getDb().teams.count()).toBe(0);
    expect(await getDb().players.count()).toBe(0);
    expect(await outboxCount()).toBe(0);
  });

  it('an invalid update leaves the stored row and outbox unchanged', async () => {
    const t = await create('teams', team('Lions', 'LIO'));
    await expect(update('teams', t.id, { shortName: 'TOOLONG' })).rejects.toThrow(/teams row: shortName/);
    expect(await get('teams', t.id)).toEqual(t);
    expect(await outboxCount()).toBe(1);
  });

  it('update of a missing id names the table and id', async () => {
    const id = crypto.randomUUID();
    await expect(update('teams', id, { name: 'X Team' })).rejects.toThrow(new RecordNotFoundError('teams', id));
  });
});

describe('outbox', () => {
  it('each write adds exactly one outbox entry', async () => {
    const t = await create('teams', team('Lions', 'LIO'));
    expect(await outboxCount()).toBe(1);
    const updated = await update('teams', t.id, { name: 'Lions XI' });
    expect(updated).toMatchObject({ rev: 2, name: 'Lions XI', createdAt: t.createdAt });
    expect(await outboxCount()).toBe(2);
    await archive('teams', t.id);
    expect(await outboxCount()).toBe(3);

    const entries = await getDb().outbox.toArray();
    expect(entries.map((e) => [e.table, e.id, e.op, e.attempts])).toEqual([
      ['teams', t.id, 'upsert', 0],
      ['teams', t.id, 'upsert', 0],
      ['teams', t.id, 'delete', 0],
    ]);
    expect(entries[2].payload).toMatchObject({ id: t.id, rev: 3 });
  });
});

describe('archive and search', () => {
  it('archived rows are hidden from search but kept', async () => {
    const t = await create('teams', team('Lions', 'LIO'));
    await create('teams', team('Tigers', 'TIG'));
    await create('players', player('Kumar Sangakkara'));
    await archive('teams', t.id);
    expect((await searchTeams('')).map((x) => x.name)).toEqual(['Tigers']);
    expect((await searchPlayers('sanga')).length).toBe(1);
    expect((await get('teams', t.id))?.deletedAt).not.toBeNull();
  });

  it('addToSquad keeps one link per pair; a player can be in two teams', async () => {
    const a = await create('teams', team('Lions', 'LIO'));
    const b = await create('teams', team('Tigers', 'TIG'));
    const p = await create('players', player('Kumar Sangakkara'));
    const first = await addToSquad(a.id, p.id);
    expect(await addToSquad(a.id, p.id)).toEqual(first);
    await addToSquad(b.id, p.id);
    await archive('squadMembers', first.id);
    expect(await listSquad(a.id)).toEqual([]);
    expect((await listSquad(b.id)).map((e) => e.player.id)).toEqual([p.id]);
  });
});

describe('match events', () => {
  it('appendEvent assigns seq 0,1,2 and undoLastEvent marks only the last as deleted', async () => {
    const a = await create('teams', team('Lions', 'LIO'));
    const b = await create('teams', team('Tigers', 'TIG'));
    const m = await create('matches', match(a.id, b.id));
    const e0 = await appendEvent(m.id, { innings: 1, kind: 'swap', payload: {} });
    const e1 = await appendEvent(m.id, { innings: 1, kind: 'penalty', payload: { side: 'batting', runs: 5 } });
    const e2 = await appendEvent(m.id, { innings: 1, kind: 'swap', payload: {} });
    expect([e0.seq, e1.seq, e2.seq]).toEqual([0, 1, 2]);

    const undone = await undoLastEvent(m.id);
    expect(undone?.id).toBe(e2.id);

    reload();
    expect((await get('matchEvents', e0.id))?.deletedAt).toBeNull();
    expect((await get('matchEvents', e1.id))?.deletedAt).toBeNull();
    expect((await get('matchEvents', e2.id))?.deletedAt).not.toBeNull();
    expect((await listEvents(m.id)).map((e) => e.seq)).toEqual([0, 1]);
    expect(await getDb().matchEvents.count()).toBe(3);

    const e3 = await appendEvent(m.id, { innings: 1, kind: 'swap', payload: {} });
    expect(e3.seq).toBe(3);
  });

  it('appendEvent to a missing match throws and writes nothing', async () => {
    await expect(appendEvent(crypto.randomUUID(), { innings: 1, kind: 'swap', payload: {} })).rejects.toThrow(
      RecordNotFoundError,
    );
    expect(await getDb().matchEvents.count()).toBe(0);
    expect(await outboxCount()).toBe(0);
  });

  it('undoLastEvent with no events returns null', async () => {
    expect(await undoLastEvent(crypto.randomUUID())).toBeNull();
  });
});

describe('SR-28: many players at once', () => {
  const setup = async () => (await create('teams', team('Lions', 'LIO'))).id;

  it('makes the players and squad links, in the order of the list', async () => {
    const id = await setup();
    const ids = await addPlayers(id, ['Zed Last', 'Amal First']);
    expect((await Promise.all(ids.map((p) => get('players', p)))).map((p) => p?.fullName)).toEqual(['Zed Last', 'Amal First']);
    expect((await listSquad(id)).map((e) => e.player.id).sort()).toEqual([...ids].sort());
  });

  it.each([
    ['a bad name', ['Good Name', 'X']],
    ['a name twice', ['Good Name', 'good name']],
    ['a name already in the squad', ['Good Name', 'Old Player']],
    ['more than 50 names', Array.from({ length: 51 }, (_, i) => `Player ${i}`)],
  ])('refuses %s and writes nothing', async (_, names) => {
    const id = await setup();
    await addPlayers(id, ['Old Player']);
    const before = await outboxCount();
    await expect(addPlayers(id, names)).rejects.toThrow(PlayerNamesError);
    expect(await searchPlayers()).toHaveLength(1);
    expect(await outboxCount()).toBe(before);
  });

  it('a write that fails in the middle leaves nothing behind', async () => {
    const id = await setup();
    const before = await outboxCount();
    let writes = 0;
    getDb().squadMembers.hook('creating', () => { if (++writes === 2) throw new Error('disk full'); });
    await expect(addPlayers(id, ['Kamal', 'Nimal', 'Ruwan'])).rejects.toThrow('disk full');
    expect(writes).toBe(2);
    expect(await searchPlayers()).toEqual([]);
    expect(await listSquad(id)).toEqual([]);
    expect(await outboxCount()).toBe(before);
  });

  it('two calls at the same time add the names once', async () => {
    const id = await setup();
    const done = await Promise.allSettled([addPlayers(id, ['Kamal', 'Nimal']), addPlayers(id, ['Kamal', 'Nimal'])]);
    expect(done.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await listSquad(id)).toHaveLength(2);
  });

  it('refuses an archived team and writes nothing', async () => {
    const id = await setup();
    await archive('teams', id);
    await expect(addPlayers(id, ['Kamal'])).rejects.toThrow(RecordNotFoundError);
    expect(await searchPlayers()).toEqual([]);
  });
});

describe('storage', () => {
  it('throws StorageUnavailableError when IndexedDB is missing', () => {
    closeDb();
    vi.stubGlobal('indexedDB', undefined);
    expect(() => getDb()).toThrow(StorageUnavailableError);
  });
});

describe('AC-4: unique active team name', () => {
  it('refuses a same name (case-insensitive, trimmed) on create and on rename', async () => {
    await create('teams', team('Lions', 'LIO'));
    await expect(create('teams', team('  lions ', 'LIX'))).rejects.toBeInstanceOf(DuplicateTeamNameError);
    const other = await create('teams', team('Tigers', 'TIG'));
    await expect(update('teams', other.id, { name: 'LIONS' })).rejects.toBeInstanceOf(DuplicateTeamNameError);
    await update('teams', other.id, { colour: '#112233' });
    expect(await searchTeams()).toHaveLength(2);
  });

  it('allows the name again once the first team is archived', async () => {
    const a = await create('teams', team('Lions', 'LIO'));
    await archive('teams', a.id);
    await create('teams', team('Lions', 'LIO'));
    expect(await searchTeams('lions')).toHaveLength(1);
  });
});
