import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, newCup, play, run, start, superOver, undo } from './__tests__/kit';
import { stopMatch } from '../domain/actions';
import { FIGURES_VERSION, type Figures } from './matchStore';
import { loadPointsTable } from './pointsTable';
import { archive, get, listMatches, update } from './repo';
import { deleteDb, getDb } from './schema';
import { makeFixtures } from './tournaments';

beforeEach(async () => { await deleteDb(); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

/** A league with its fixtures. */
async function league() {
  const l = await newCup('league', ['Ants', 'Bees', 'Cats']);
  await makeFixtures(l.cup, false);
  return l;
}

describe('the points table from the stored balls', () => {
  it('counts finished matches only, a rename changes nothing, and Undo takes the match out (AC-113)', async () => {
    const l = await league(), [ants, bees, cats] = l.teams;
    expect(await loadPointsTable(l.cup)).toMatchObject({ finished: 0, groups: [[{ teamId: ants }, { teamId: bees }, { teamId: cats }]] });
    const id = await play(l, ants, cats);
    await update('teams', cats, { name: 'Tigers' });
    await archive('teams', ants);
    // Ants 6 all out: 6 balls count = 6.000. Cats 7 in 2 balls = 21.000. Bees have not played.
    expect(await loadPointsTable(l.cup)).toEqual({ finished: 1, groups: [[
      { teamId: cats, p: 1, w: 1, l: 0, t: 0, nr: 0, pts: 3, nrr: 15, level: false },
      { teamId: bees, p: 0, w: 0, l: 0, t: 0, nr: 0, pts: 0, nrr: null, level: false },
      { teamId: ants, p: 1, w: 0, l: 1, t: 0, nr: 0, pts: 0, nrr: -15, level: false },
    ]] });
    await undo(id);
    expect(await loadPointsTable(l.cup)).toMatchObject({ finished: 0 });
    await archive('tournaments', l.cup);
    expect(await loadPointsTable(l.cup)).toBeNull();
    expect(await loadPointsTable(crypto.randomUUID())).toBeNull();
  });

  it('reads the figures saved with the last ball, and replays the balls when they are missing or old', async () => {
    const l = await league(), id = await play(l, l.teams[0], l.teams[1]), db = getDb();
    const table = await loadPointsTable(l.cup), key = `figures:${id}`, saved = (await db.meta.get(key))!;
    expect(saved.value).toEqual({ v: FIGURES_VERSION, rev: (await get('matches', id))!.rev, result: { kind: 'win', winner: l.teams[1], text: 'Bees won by 1 wicket' }, innings: [{ team: l.teams[0], runs: 6, balls: 6 }, { team: l.teams[1], runs: 7, balls: 2 }], players: { bat: expect.any(Array), bowl: expect.any(Array), field: expect.any(Array) }, at: (await db.matchEvents.toArray()).filter((e) => e.kind === 'ball').map((e) => e.createdAt).sort()[0] });
    // Without its balls: the saved figures are enough.
    const balls = await db.matchEvents.toArray();
    await db.matchEvents.clear();
    expect(await loadPointsTable(l.cup)).toEqual(table);
    await db.matchEvents.bulkAdd(balls);
    // Wrong figures from before a change of the match, or from older rules, are not used.
    const wrong = (saved.value as Figures).innings.map((i) => ({ ...i, runs: i.runs + 1 }));
    for (const old of [{ rev: 1 }, { v: FIGURES_VERSION - 1 }, { result: null }]) {
      await db.meta.put({ key, value: { ...(saved.value as Figures), innings: wrong, ...old } });
      expect(await loadPointsTable(l.cup), Object.keys(old)[0]).toEqual(table);
    }
    await db.meta.delete(key);
    expect(await loadPointsTable(l.cup)).toEqual(table);
  });

  it('after Undo the match can end another way, and the table follows', async () => {
    const l = await league(), [ants, bees] = l.teams, id = await play(l, ants, bees);
    await undo(id); // Bees are 6 for 0 again, Ants made 6
    await act(id, run(0, true));
    expect(await get('matches', id)).toMatchObject({ result: { kind: 'tie' } });
    // Both made 6 and were all out: 6.000 each.
    const row = { p: 1, w: 0, l: 0, t: 1, nr: 0, pts: 1, nrr: 0 };
    expect(await loadPointsTable(l.cup)).toMatchObject({ finished: 1, groups: [[{ teamId: ants, ...row, level: false }, { teamId: bees, ...row, level: true }, { p: 0, level: false }]] });
  });

  it.each(['no_result', 'abandoned'] as const)('a match that ends as %s counts as NR, also when its figures are lost, and Undo takes it out (AC-20, AC-146)', async (kind) => {
    const l = await league(), [ants, bees] = l.teams, id = await start(l, ants, bees);
    await act(id, (s) => stopMatch(s, kind, 'Rain'));
    expect(await get('matches', id)).toMatchObject({ status: 'abandoned', result: { kind, reason: 'Rain' } });
    for (const lost of [false, true]) {
      if (lost) await getDb().meta.clear();
      const table = (await loadPointsTable(l.cup))!;
      expect('groups' in table && table.groups[0].map((r) => [r.p, r.nr, r.pts, r.nrr])).toEqual([[1, 1, 1, null], [1, 1, 1, null], [0, 0, 0, null]]);
    }
    await undo(id);
    expect(await get('matches', id)).toMatchObject({ status: 'live', result: null });
    expect(await loadPointsTable(l.cup)).toMatchObject({ finished: 0 });
  });

  it('a super over gives the win, but its runs are not in the net run rate (AC-150)', async () => {
    const l = await league(), [ants, bees] = l.teams, id = await play(l, ants, bees, 6);
    const row = async () => {
      const t = (await loadPointsTable(l.cup))!;
      if (!('groups' in t)) throw new Error('broken');
      return t.groups[0].filter((r) => r.p).map((r) => [r.teamId, r.w, r.l, r.t, r.nrr]);
    };
    expect(await row()).toEqual([[ants, 0, 0, 1, 0], [bees, 0, 0, 1, 0]]);
    await superOver(id, 6); // Bees 1, Ants 6
    expect(await get('matches', id)).toMatchObject({ status: 'completed', result: { kind: 'win', winner: ants, text: 'Match tied. Ants won the super over' } });
    expect(await row()).toEqual([[ants, 1, 0, 0, 0], [bees, 0, 1, 0, 0]]);
    await getDb().meta.clear();
    expect(await row()).toEqual([[ants, 1, 0, 0, 0], [bees, 0, 1, 0, 0]]);
    await undo(id);
    expect(await get('matches', id)).toMatchObject({ status: 'live', result: null });
  });

  it('the runs of a stopped match are left out of the net run rate (AC-146)', async () => {
    const l = await league(), [ants, bees, cats] = l.teams;
    await play(l, ants, cats);
    const before = (await loadPointsTable(l.cup))!, id = await play(l, ants, bees);
    await undo(id);
    await act(id, (s) => stopMatch(s, 'no_result', 'Rain'));
    const after = (await loadPointsTable(l.cup))!;
    if (!('groups' in before && 'groups' in after)) throw new Error('broken');
    const nrr = (t: typeof before) => new Map(t.groups[0].map((r) => [r.teamId, r.nrr]));
    expect(nrr(after)).toEqual(nrr(before));
  });

  it('SR-31 (AC-114): names a finished match that cannot be counted, and gives no table', async () => {
    const l = await league(), [ants, bees, cats] = l.teams;
    await play(l, bees, cats);
    const id = await play(l, ants, cats), db = getDb();
    const good = (await get('matches', id))!;
    const refused = async (why: string) => {
      expect(await loadPointsTable(l.cup), why).toMatchObject({ broken: { id } });
      expect(vi.mocked(console.error).mock.lastCall?.slice(1), why).toEqual([id, expect.objectContaining({ message: expect.stringContaining(why) })]);
      await db.matches.put(good);
    };
    await update('matches', id, { result: null });
    await refused('has no result');
    await update('matches', id, { result: { kind: 'win', winner: ants, text: 'Ants won by 1 run' } });
    await refused('not the result of its balls');
    await update('matches', id, { result: { kind: 'tie', text: 'Match tied' } });
    await refused('not the result of its balls');
    await db.matches.put({ ...good, result: { kind: 'tie', text: 'Match tied' } }); // the same rev
    await refused('not the result of its balls');
    await db.matches.put({ ...good, [good.teamA === ants ? 'teamA' : 'teamB']: crypto.randomUUID() });
    await refused('not in the tournament');
    await db.matches.put({ ...good, result: { kind: 'walk_over', winner: bees, reason: 'Late' } });
    await refused("has balls, but its result is 'walk_over'");
    await db.matches.put({ ...good, status: 'abandoned', result: { kind: 'no_result', reason: 'Rain' } });
    await refused('not the result of its balls');
    expect(await loadPointsTable(l.cup)).toMatchObject({ finished: 2 });
    await db.meta.clear();
    const [, ball] = (await db.matchEvents.where('matchId').equals(id).toArray()).filter((e) => e.kind === 'ball');
    await db.matchEvents.delete(ball.id);
    await refused('event');
  });
});
