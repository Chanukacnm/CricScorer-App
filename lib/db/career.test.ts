import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bringIn, playBall, setBowler } from '../domain/actions';
import { act, matchOf, newCup, play, run, start, undo } from './__tests__/kit';
import { loadCareer } from './career';
import { chooseWinner, makeDraw } from './knockout';
import { FIGURES_VERSION, saveSetup, type Figures } from './matchStore';
import { keepFigures } from './pointsTable';
import { get, update } from './repo';
import { deleteDb, getDb } from './schema';
import { makeFixtures } from './tournaments';

beforeEach(async () => { await deleteDb(); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

/** "matches | batting | bowling | fielding", only the main figures. */
async function record(playerId: string) {
  const all = await loadCareer(playerId);
  if ('broken' in all) throw new Error('broken');
  const [bat, bowl, field] = all.parts.map((p) => new Map(p.rows));
  return [all.matches, `${bat.get('Innings')} inn ${bat.get('Runs')} runs avg ${bat.get('Average')}`, bowl.size ? `${bowl.get('Overs')} ov ${bowl.get('Best')}` : 'no bowling', `${field.get('Catches')} c`];
}

async function league() {
  const l = await newCup('league', ['Ants', 'Bees', 'Cats']);
  await makeFixtures(l.cup, false);
  return l;
}

describe('the career from the stored balls (AC-138)', () => {
  it('counts finished matches with the player in the XI, and Undo takes a match out', async () => {
    const l = await league(), [ants, bees, cats] = l.teams, [one, two] = l.players.get(ants)!;
    expect((await loadCareer(one)) as object).toMatchObject({ matches: 0 });
    const id = await play(l, ants, bees); // Ants One 6 and out, bowled 2 balls for 7; Ants Two faced nothing
    await play(l, bees, cats); // not their match
    await start(l, ants, cats); // in progress
    expect(await record(one)).toEqual([1, '1 inn 6 runs avg 6.00', '0.2 ov 0/7', '0 c']);
    expect(await record(two)).toEqual([1, '1 inn 0 runs avg –', 'no bowling', '0 c']);
    expect((await record(l.players.get(bees)![0]))[0]).toBe(2);
    await undo(id);
    expect(await loadCareer(one)).toMatchObject({ matches: 0 });
    await act(id, run(0, true)); // a tie
    expect(await record(one)).toEqual([1, '1 inn 6 runs avg 6.00', '0.2 ov 1/6', '0 c']);
  });

  it('counts a match outside a tournament, and a player who did not bat or bowl', async () => {
    const l = await league(), [ants, bees] = l.teams, [a1, a2] = l.players.get(ants)!, [b1, b2] = l.players.get(bees)!, [extra] = l.players.get(l.teams[2])!;
    await play(l, ants, bees);
    const id = await saveSetup(null, {
      teamA: ants, teamB: bees, xiA: [a1, a2, extra], xiB: [b1, b2], overs: 1, ballType: 'tennis', ground: null, startsAt: null,
      tossWinner: bees, tossDecision: 'bat', captainA: a1, captainB: b1, keeperA: a2, keeperB: b2,
    }, 'live');
    for (const p of [b1, b2]) await act(id, (s) => bringIn(s, p));
    await act(id, (s) => setBowler(s, a1));
    await act(id, (s) => playBall(s, { runs: 0, extra: 'none', boundary: false, wicket: { type: 'caught', playerOut: b1, fielder: a2 } }));
    for (const p of [a1, a2]) await act(id, (s) => bringIn(s, p));
    await act(id, (s) => setBowler(s, b1));
    await act(id, run(4));
    expect(await record(a2)).toEqual([2, '2 inn 0 runs avg –', 'no bowling', '1 c']);
    expect(await record(a1)).toEqual([2, '2 inn 10 runs avg 10.00', '0.3 ov 1/0', '0 c']);
    expect(await loadCareer(extra)).toMatchObject({ matches: 1, parts: [{ rows: [] }, { rows: [] }, { rows: [['Catches', '0'], ['Run outs', '0'], ['Stumpings', '0']] }] });
  });

  it('a walk-over is not a match played', async () => {
    const w = await newCup('knockout', ['Eels', 'Foxes']), [eels, foxes] = w.teams;
    await makeDraw(w.cup, w.teams);
    const { id, teamA } = await matchOf(w.cup, eels, foxes), xi = w.players.get(teamA)!;
    await update('matches', id, { xiA: xi }); // the setup was saved before
    await chooseWinner(id, eels);
    expect(await loadCareer(xi[0])).toMatchObject({ matches: 0 });
  });

  it('figures of an older version are replayed, and stored once for this player only', async () => {
    const l = await league(), [ants, bees, cats] = l.teams, [one] = l.players.get(ants)!, db = getDb();
    const [mine, other] = [await play(l, ants, bees), await play(l, bees, cats)], keys = [mine, other].map((id) => `figures:${id}`);
    const before = await loadCareer(one), rows = await db.meta.bulkGet(keys);
    for (const row of rows) {
      const { players: { bat, bowl }, ...figures } = row!.value as Figures;
      await db.meta.put({ key: row!.key, value: { ...figures, v: FIGURES_VERSION - 1, players: { bat, bowl } } }); // as 020 saved them
    }
    expect(await loadCareer(one)).toEqual(before);
    await keepFigures({ playerId: one });
    expect((await db.meta.bulkGet(keys)).map((r) => (r!.value as Figures).v)).toEqual([FIGURES_VERSION, FIGURES_VERSION - 1]);
    expect(await db.meta.get(keys[0])).toEqual(rows[0]);
  });
});

it('AC-139 (SR-36): names a finished match of the player that cannot be counted, and gives no record', async () => {
  const l = await league(), [ants, bees, cats] = l.teams, [one] = l.players.get(ants)!, db = getDb();
  await play(l, ants, cats);
  const id = await play(l, ants, bees), good = (await get('matches', id))!, name = good.teamA === ants ? 'Ants v Bees' : 'Bees v Ants';
  const refused = async (why: string) => {
    expect(await loadCareer(one), why).toMatchObject({ broken: { id }, name });
    expect(vi.mocked(console.error).mock.lastCall, why).toEqual([expect.stringContaining('career'), id, expect.objectContaining({ message: expect.stringContaining(why) })]);
    expect(await loadCareer(l.players.get(cats)![0]), 'another player').toMatchObject({ matches: 1 });
    await db.matches.put(good);
  };
  await db.matches.put({ ...good, result: null });
  await refused('has no result');
  await db.matches.put({ ...good, result: { kind: 'tie', text: 'Match tied' } });
  await refused('not the result of its balls');
  const saved = (await db.meta.get(`figures:${id}`))!, figures = saved.value as Figures;
  const line = { id: one, team: bees, w: 0, r: 1, bl: 1, m: 0, c: 1, ro: 0, st: 0, b: 1, f: 0, s: 0, out: false };
  for (const part of ['bat', 'bowl', 'field'] as const) {
    await db.meta.put({ ...saved, value: { ...figures, players: { ...figures.players, [part]: [line] } } });
    await refused('a team they did not play for');
  }
  await db.meta.put(saved);
  expect(await loadCareer(one)).toMatchObject({ matches: 2 });
});
