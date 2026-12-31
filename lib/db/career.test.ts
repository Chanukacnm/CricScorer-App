import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bringIn, playBall, setBowler, stopMatch } from '../domain/actions';
import { act, matchOf, newCup, play, run, start, superOver, undo } from './__tests__/kit';
import { career, filterKeys, lastInnings } from '../domain/career';
import { loadCareer } from './career';
import { chooseWinner, makeDraw } from './knockout';
import { FIGURES_VERSION, saveSetup, type Figures } from './matchStore';
import { keepFigures } from './pointsTable';
import { get, update } from './repo';
import { deleteDb, getDb } from './schema';
import { makeFixtures } from './tournaments';

beforeEach(async () => { await deleteDb(); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

async function good(playerId: string) {
  const all = await loadCareer(playerId);
  if ('broken' in all) throw new Error('broken');
  return all;
}

/** "matches | batting | bowling | fielding", only the main figures. */
async function record(playerId: string) {
  const all = career(playerId, (await good(playerId)).matches);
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
    expect((await good(one)).matches).toEqual([]);
    const id = await play(l, ants, bees); // Ants One 6 and out, bowled 2 balls for 7; Ants Two faced nothing
    await play(l, bees, cats); // not their match
    await start(l, ants, cats); // in progress
    expect(await record(one)).toEqual([1, '1 inn 6 runs avg 6.00', '0.2 ov 0/7', '0 c']);
    expect(await record(two)).toEqual([1, '1 inn 0 runs avg –', 'no bowling', '0 c']);
    expect((await record(l.players.get(bees)![0]))[0]).toBe(2);
    await undo(id);
    expect((await good(one)).matches).toEqual([]);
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
    expect(career(extra, (await good(extra)).matches)).toMatchObject({ matches: 1, parts: [{ rows: [] }, { rows: [] }, { rows: [['Catches', '0'], ['Run outs', '0'], ['Stumpings', '0']] }] });
  });

  it('counts the figures of a match that stopped, but not a match without a ball (AC-146)', async () => {
    const l = await league(), [ants, bees, cats] = l.teams, [one, two] = l.players.get(ants)!, [bee] = l.players.get(bees)!;
    const id = await start(l, ants, bees);
    for (const p of [one, two]) await act(id, (s) => bringIn(s, p));
    await act(id, (s) => setBowler(s, bee));
    await act(id, run(4));
    await act(id, (s) => stopMatch(s, 'no_result', 'Rain'));
    const none = await start(l, ants, cats);
    for (const p of [one, two]) await act(none, (s) => bringIn(s, p));
    await act(none, (s) => stopMatch(s, 'abandoned', 'Rain'));
    for (const lost of [false, true]) {
      if (lost) await getDb().meta.clear();
      expect(await record(one)).toEqual([1, '1 inn 4 runs avg –', 'no bowling', '0 c']);
      const [played, , bowling] = await record(bee);
      expect([played, bowling]).toEqual([1, '0.1 ov 0/4']);
    }
  });

  it('leaves out the super over (AC-150)', async () => {
    const l = await league(), [ants, bees] = l.teams, ids = [l.players.get(ants)![0], l.players.get(bees)![0]];
    const id = await play(l, ants, bees, 6), before = await Promise.all(ids.map(record));
    await superOver(id, 6);
    for (const lost of [false, true]) {
      if (lost) await getDb().meta.clear();
      expect(await Promise.all(ids.map(record))).toEqual(before);
    }
  });

  it('a walk-over is not a match played', async () => {
    const w = await newCup('knockout', ['Eels', 'Foxes']), [eels, foxes] = w.teams;
    await makeDraw(w.cup, w.teams);
    const { id, teamA } = await matchOf(w.cup, eels, foxes), xi = w.players.get(teamA)!;
    await update('matches', id, { xiA: xi }); // the setup was saved before
    await chooseWinner(id, eels);
    expect((await good(xi[0])).matches).toEqual([]);
  });

  it('figures of an older version are replayed, and stored once for this player only', async () => {
    const l = await league(), [ants, bees, cats] = l.teams, [one] = l.players.get(ants)!, db = getDb();
    const [mine, other] = [await play(l, ants, bees), await play(l, bees, cats)], keys = [mine, other].map((id) => `figures:${id}`);
    const before = await loadCareer(one), rows = await db.meta.bulkGet(keys);
    for (const row of rows) {
      const { at, ...figures } = row!.value as Figures;
      expect(at).toBeTruthy();
      await db.meta.put({ key: row!.key, value: { ...figures, v: FIGURES_VERSION - 1 } }); // as 004 saved them
    }
    expect(await loadCareer(one)).toEqual(before);
    await keepFigures({ playerId: one });
    expect((await db.meta.bulkGet(keys)).map((r) => (r!.value as Figures).v)).toEqual([FIGURES_VERSION, FIGURES_VERSION - 1]);
    expect(await db.meta.get(keys[0])).toEqual(rows[0]);
  });
});

it('AC-140: gives the tournament, team and ball type of each match, also when the player changed teams', async () => {
  const l = await league(), [ants, bees, cats] = l.teams, [one] = l.players.get(ants)!, [c1, c2] = l.players.get(cats)!, [b1, b2] = l.players.get(bees)!;
  await start(l, ants, cats); // in progress
  await play(l, ants, bees);
  const id = await saveSetup(null, {
    teamA: bees, teamB: cats, xiA: [b1, b2], xiB: [c1, one], overs: 1, ballType: 'leather', ground: null, startsAt: '2020-01-01T00:00:00.000Z',
    tossWinner: cats, tossDecision: 'bat', captainA: b1, captainB: c1, keeperA: b1, keeperB: c1,
  }, 'live');
  for (const [xi, bowler, balls] of [[[one, c1], b1, [run(4), run(0, true)]], [[b1, b2], one, [run(6)]]] as const) {
    for (const p of xi) await act(id, (s) => bringIn(s, p));
    await act(id, (s) => setBowler(s, bowler));
    for (const ball of balls) await act(id, ball);
  }
  await getDb().tournaments.update(l.cup, { deletedAt: '2027-02-01T00:00:00.000Z' });
  const { matches, teams, tournaments } = await good(one);
  expect(matches.map(filterKeys)).toEqual(expect.arrayContaining([[`tournament:${l.cup}`, `team:${ants}`, 'ball:tennis'], [`team:${cats}`, 'ball:leather']]));
  expect([matches.length, tournaments.map((t) => t.name), teams.get(ants), teams.get(cats), teams.get(bees)]).toEqual([2, ['Cup'], 'Ants', 'Cats', 'Bees']);
  expect((await good(c2)).matches).toEqual([]);
  // Newest first by the first ball. The start time of this match is years before the other one.
  expect(lastInnings(one, matches).map((x) => [x.id === id, x.against, x.bat, x.bowl])).toEqual([[true, bees, '4 (2)', '0/6 (0.1 ov)'], [false, bees, '6 (2)', '0/7 (0.2 ov)']]);
});

it('AC-141: the time of an innings is its first ball that was not undone', async () => {
  const l = await league(), [ants, bees] = l.teams, [one] = l.players.get(ants)!, db = getDb(), id = await start(l, ants, bees);
  for (const p of l.players.get(ants)!) await act(id, (s) => bringIn(s, p));
  await act(id, (s) => setBowler(s, l.players.get(bees)![0]));
  await act(id, run(1));
  await undo(id);
  await act(id, run(0, true));
  for (const p of l.players.get(bees)!) await act(id, (s) => bringIn(s, p));
  await act(id, (s) => setBowler(s, one));
  await act(id, run(1));
  const events = (await db.matchEvents.toArray()).sort((x, y) => x.seq - y.seq);
  await db.matchEvents.bulkPut(events.map((e, i) => ({ ...e, createdAt: new Date(Date.UTC(2027, 0, 1 + i)).toISOString() })));
  await db.meta.delete(`figures:${id}`);
  const balls = events.flatMap((e, i) => (e.kind === 'ball' ? [i] : []));
  expect([balls.length, events[balls[0]].deletedAt === null]).toEqual([3, false]);
  expect((await good(one)).matches[0].at).toBe(new Date(Date.UTC(2027, 0, 1 + balls[1])).toISOString());
});

it('AC-139 (SR-36): names a finished match of the player that cannot be counted, and gives no record', async () => {
  const l = await league(), [ants, bees, cats] = l.teams, [one] = l.players.get(ants)!, db = getDb();
  await play(l, ants, cats);
  const id = await play(l, ants, bees), good = (await get('matches', id))!, name = good.teamA === ants ? 'Ants v Bees' : 'Bees v Ants';
  const refused = async (why: string, shown = name) => {
    expect(await loadCareer(one), why).toMatchObject({ broken: { id }, name: shown });
    expect(vi.mocked(console.error).mock.lastCall, why).toEqual([expect.stringContaining('career'), id, expect.objectContaining({ message: expect.stringContaining(why) })]);
    expect(await loadCareer(l.players.get(cats)![0]), 'another player').toMatchObject({ matches: [{ against: ants }] });
    await db.matches.put(good);
  };
  await db.matches.put({ ...good, tournamentId: crypto.randomUUID() });
  await refused('its tournament was not found');
  await db.matches.put({ ...good, result: null });
  await refused('has no result');
  await db.matches.put({ ...good, result: { kind: 'tie', text: 'Match tied' } });
  await refused('not the result of its balls');
  const saved = (await db.meta.get(`figures:${id}`))!, figures = saved.value as Figures;
  // Without a ball, when the figures are worked out again.
  const balls = await db.matchEvents.where('matchId').equals(id).toArray();
  await db.meta.delete(saved.key);
  await db.matchEvents.bulkDelete(balls.map((e) => e.id));
  await refused('not the result of its balls');
  await db.matchEvents.bulkAdd(balls);
  for (const at of [undefined, '', 'yesterday']) {
    await db.meta.put({ ...saved, value: { ...figures, at } });
    await refused('no time');
  }
  await db.meta.put(saved);
  const team = (await get('teams', bees))!;
  await db.teams.delete(bees);
  await refused('one of its teams was not found', name.replace('Bees', 'Unknown team'));
  await db.teams.put(team);
  const line = { id: one, team: bees, w: 0, r: 1, bl: 1, m: 0, c: 1, ro: 0, st: 0, b: 1, f: 0, s: 0, out: false };
  for (const part of ['bat', 'bowl', 'field'] as const) {
    await db.meta.put({ ...saved, value: { ...figures, players: { ...figures.players, [part]: [line] } } });
    await refused('a team they did not play for');
  }
  await db.meta.put(saved);
  expect(await loadCareer(one)).toMatchObject({ matches: [{}, {}] });
});
