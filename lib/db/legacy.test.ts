import { beforeEach, describe, expect, it } from 'vitest';
import { addBall, calc, newMatch, sampleMatch, type Match as LegacyMatch } from '../domain/scoring';
import { deleteDb, getDb } from './schema';
import { addToSquad, listActive, listEvents } from './repo';
import { deriveShortName, LEGACY_KEY, LegacyMigrationError, migrateLegacy, MIGRATED_KEY, loadLegacyMatch, saveLegacyMatch, StaleMatchError, syncLegacyMatch, toLegacyMatch } from './legacy';

/** In-memory stand-in for window.localStorage. */
function fakeStorage(init: Record<string, string> = {}) {
  const map = new Map(Object.entries(init));
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

/** The value the old Scorer saved: the UI object around the match. */
const uiValue = (m: LegacyMatch) =>
  JSON.stringify({ m, x: null, wk: null, tab: 'live', draft: { tA: 'A', tB: 'B', pA: '', pB: '', ov: '10', first: 'A' }, err: null });

const summary = (m: LegacyMatch) =>
  m.inn.map((_, k) => {
    const c = calc(m, k);
    return {
      tot: c.tot, wk: c.wk, legal: c.legal, ext: c.ext, order: c.order,
      overs: c.overs.map((o) => ({ r: o.r, w: o.w, bw: o.bw, balls: o.b })),
      cur: c.cur.b, bat: c.B, bowl: c.W,
    };
  });

async function rowCounts() {
  const db = getDb();
  return Promise.all([db.teams.count(), db.players.count(), db.squadMembers.count(), db.matches.count(), db.matchEvents.count(), db.outbox.count()]);
}

async function rebuild(matchId: string) {
  const [match] = (await listActive('matches')).filter((x) => x.id === matchId);
  return toLegacyMatch(match, await listEvents(matchId), await listActive('teams'), await listActive('players'));
}

beforeEach(async () => {
  await deleteDb();
});

describe('AC-2: legacy sample match moves into IndexedDB unchanged', () => {
  it('rebuilds the same score, scorecard and overs for both innings and renames the key', async () => {
    const original = sampleMatch();
    expect(original.inn).toHaveLength(2); // the sample is half-way through innings 2
    const raw = uiValue(original);
    const storage = fakeStorage({ [LEGACY_KEY]: raw });

    const matchId = await migrateLegacy(storage);
    expect(matchId).toBeTruthy();

    const rebuilt = await rebuild(matchId!);
    expect(summary(rebuilt)).toEqual(summary(original));
    expect(rebuilt.result).toBe(original.result);
    expect(rebuilt.cfg).toEqual(original.cfg);
    // The live crease (batters and bowler) is the same, so scoring can go on.
    expect(rebuilt.inn.map(({ st, ns, bw, closed }) => ({ st, ns, bw, closed })))
      .toEqual(original.inn.map(({ st, ns, bw, closed }) => ({ st, ns, bw, closed })));

    const [teams, players, squads, matches] = await rowCounts();
    expect([teams, players, squads, matches]).toEqual([2, 22, 22, 1]);
    const [match] = await listActive('matches');
    expect(match.status).toBe('live');
    expect(match.result).toBeNull();

    expect(storage.map.has(LEGACY_KEY)).toBe(false);
    expect(storage.map.get(MIGRATED_KEY)).toBe(raw);
  });

  it('keeps a completed match result', async () => {
    const m = sampleMatch();
    // Finish the match with the old engine rules: bowl out innings 2.
    for (let g = 0; g < 400 && !m.result; g++) {
      const inn = m.inn[m.inn.length - 1];
      const c = calc(m, m.inn.length - 1);
      if (inn.st == null) { inn.st = c.B.findIndex((b) => !b.in); continue; }
      if (inn.ns == null) { inn.ns = c.B.findIndex((b) => !b.in); continue; }
      if (inn.bw == null) { inn.bw = c.overs.length % 2 ? 9 : 10; continue; }
      addBall(m, 0, null, { t: 'Bowled', who: inn.st });
    }
    expect(m.result).toBeTruthy();

    const id = await migrateLegacy(fakeStorage({ [LEGACY_KEY]: uiValue(m) }));
    const [match] = await listActive('matches');
    expect(match.status).toBe('completed');
    expect(match.result?.kind).toBe('win');
    const rebuilt = await rebuild(id!);
    expect(rebuilt.result).toBe(m.result);
    expect(summary(rebuilt)).toEqual(summary(m));
  });
});

describe('AC-3 / AC-59: malformed legacy data is rejected, nothing is written', () => {
  const expectRejected = async (raw: string) => {
    const storage = fakeStorage({ [LEGACY_KEY]: raw });
    await expect(migrateLegacy(storage)).rejects.toBeInstanceOf(LegacyMigrationError);
    expect(storage.map.get(LEGACY_KEY)).toBe(raw);
    expect(storage.map.has(MIGRATED_KEY)).toBe(false);
    expect(await rowCounts()).toEqual([0, 0, 0, 0, 0, 0]);
  };

  it('rejects a value that is not JSON', async () => {
    await expectRejected('{"m": {not json');
  });

  it('rejects a structurally wrong value (runs 9)', async () => {
    const m = sampleMatch();
    m.inn[0].ev[3].r = 9;
    await expectRejected(uiValue(m));
  });

  it('rejects a player index outside the team list', async () => {
    const m = sampleMatch();
    m.inn[0].ev[0].bw = 40;
    await expectRejected(uiValue(m));
  });

  it('rejects data the shared schema refuses, without a partial write', async () => {
    // A 1-letter player name passes the old app but not playerSchema (2-60 chars).
    const m = sampleMatch();
    m.cfg.teams.B.pl[10] = 'Z';
    await expectRejected(uiValue(m));
  });
});

describe('no legacy data', () => {
  it('does nothing when the key is missing', async () => {
    const storage = fakeStorage();
    expect(await migrateLegacy(storage)).toBeNull();
    expect(storage.map.size).toBe(0);
    expect(await rowCounts()).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

describe('deriveShortName', () => {
  it('gives 2-4 capital letters', () => {
    expect(deriveShortName('Harbour Hawks')).toBe('HH');
    expect(deriveShortName('Lions')).toBe('LI');
    expect(deriveShortName('Royal Challengers Bangalore Club Five')).toBe('RCBC');
    expect(deriveShortName('Élan 11')).toBe('EL');
    expect(deriveShortName('11')).toBe('XX');
  });
});

describe('a second match with the same teams', () => {
  it('reuses the teams and their players, and adds only new players', async () => {
    const first = await saveLegacyMatch(sampleMatch());
    const again = sampleMatch();
    again.cfg.teams.A.pl[10] = 'New Player';
    const second = await saveLegacyMatch(again);
    expect((await rowCounts()).slice(0, 4)).toEqual([2, 23, 23, 2]);
    expect(summary(await rebuild(second))).toEqual(summary(again));
    expect(summary(await rebuild(first))).toEqual(summary(sampleMatch()));
  });

  it('refuses a match between two teams with the same name', async () => {
    const m = sampleMatch();
    m.cfg.teams.B.name = m.cfg.teams.A.name.toUpperCase();
    await expect(saveLegacyMatch(m)).rejects.toThrow('different names');
    expect(await rowCounts()).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

describe('batting first without a toss', () => {
  it.each(['A', 'B'] as const)('stores no toss and still knows team %s bats first', async (first) => {
    const { teams } = sampleMatch().cfg;
    const id = await saveLegacyMatch(newMatch({ teams, overs: 5, first }));
    const [match] = await listActive('matches');
    expect([match.tossWinner, match.tossDecision]).toEqual([null, null]);
    expect((await rebuild(id)).cfg.first).toBe(first);
  });
});

describe('syncLegacyMatch', () => {
  it('changes nothing when a save fails half-way', async () => {
    const { teams } = sampleMatch().cfg;
    const m = newMatch({ teams, overs: 5, first: 'A' });
    const id = await saveLegacyMatch(m);
    const stored = await listEvents(id);
    const counts = await rowCounts();
    const inn = m.inn[0];
    [inn.st, inn.ns] = [inn.ns, inn.st]; // Swap strike before any ball: undoes every event first
    const hook = (_k: unknown, row: { seq: number }) => { if (row.seq >= stored.length) throw new Error('storage full'); };
    getDb().matchEvents.hook('creating', hook);
    const { version } = (await loadLegacyMatch(id))!;
    await expect(syncLegacyMatch(id, m, version)).rejects.toThrow();
    getDb().matchEvents.hook('creating').unsubscribe(hook);
    expect(await listEvents(id)).toEqual(stored);
    expect(await rowCounts()).toEqual(counts);
    await syncLegacyMatch(id, m, version);
    expect((await rebuild(id)).inn[0]).toMatchObject({ st: inn.st, ns: inn.ns });
  });
});

describe('two tabs on one match', () => {
  it('refuses a save made from an older version and keeps the other tab\'s ball', async () => {
    const id = await saveLegacyMatch(sampleMatch());
    const tabA = (await loadLegacyMatch(id))!, tabB = (await loadLegacyMatch(id))!;
    addBall(tabA.m, 4, null, null);
    const after = await syncLegacyMatch(id, tabA.m, tabA.version);
    addBall(tabB.m, 1, null, null);
    await expect(syncLegacyMatch(id, tabB.m, tabB.version)).rejects.toBeInstanceOf(StaleMatchError);
    const stored = (await loadLegacyMatch(id))!;
    expect(summary(stored.m)).toEqual(summary(tabA.m));
    expect(stored.version).toBe(after);
  });

  it('gives a new version after an undo, even when the live events look the same again', async () => {
    const id = await saveLegacyMatch(sampleMatch());
    const start = (await loadLegacyMatch(id))!;
    const m = structuredClone(start.m);
    addBall(m, 4, null, null);
    const v1 = await syncLegacyMatch(id, m, start.version);
    const v2 = await syncLegacyMatch(id, start.m, v1);
    expect(start.version < v1 && v1 < v2).toBe(true);
  });
});

describe('an old match that can be read but not moved', () => {
  it.each([
    ['16 players', (m: LegacyMatch) => { m.cfg.teams.B.pl.push(...['P12', 'P13', 'P14', 'P15', 'P16']); }],
    ['a team name over 40 characters', (m: LegacyMatch) => { m.cfg.teams.A.name = 'L'.repeat(41); }],
    ['two teams with one name', (m: LegacyMatch) => { m.cfg.teams.B.name = m.cfg.teams.A.name; }],
  ])('gives the match back with the error: %s', async (_name, change) => {
    const m = sampleMatch();
    change(m);
    const storage = fakeStorage({ [LEGACY_KEY]: uiValue(m) });
    const err = await migrateLegacy(storage).catch((e) => e);
    expect(err).toBeInstanceOf(LegacyMigrationError);
    expect(err.match).toEqual(m);
    expect(storage.map.get(LEGACY_KEY)).toBe(uiValue(m));
    expect(await rowCounts()).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

describe('an old tab that keeps scoring after the move', () => {
  it('moves the newer value too, and never the same value twice', async () => {
    const m = sampleMatch();
    const storage = fakeStorage({ [LEGACY_KEY]: uiValue(m) });
    const first = await migrateLegacy(storage);
    storage.setItem(LEGACY_KEY, uiValue(m).replace('"tab":"live"', '"tab":"card"')); // only another view was opened
    expect(await migrateLegacy(storage)).toBe(first);
    m.inn[1].ev.pop();
    storage.setItem(LEGACY_KEY, uiValue(m));
    const second = await migrateLegacy(storage);
    expect(second).not.toBe(first);
    expect(summary(await rebuild(second!))).toEqual(summary(m));
    expect((await rowCounts()).slice(0, 4)).toEqual([2, 22, 22, 2]);
  });
});

it('a player in both squads and typed on both sides becomes two players, so the match can start', async () => {
  const cfg = (A: string[], B: string[]) => newMatch({ teams: { A: { name: 'Reds', pl: A }, B: { name: 'Blues', pl: B } }, overs: 1, first: 'A' });
  await saveLegacyMatch(cfg(['Ravi', 'Ann'], ['Bea', 'Cat']));
  const db = getDb(), [ravi] = (await listActive('players')).filter((p) => p.fullName === 'Ravi');
  await addToSquad((await listActive('teams')).find((t) => t.name === 'Blues')!.id, ravi.id);
  const m = (await db.matches.get(await saveLegacyMatch(cfg(['Ravi', 'Ann'], ['Ravi', 'Bea']))))!;
  expect(m.xiA[0]).toBe(ravi.id);
  expect(new Set([...m.xiA, ...m.xiB]).size).toBe(4);
});
