import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playBall, setBowler, undoEvents, type BallInput } from '../domain/actions';
import type { State } from '../domain/engine';
import type { EventDraft } from '../domain/types';
import { FIGURES_VERSION, loadMatch, saveAction, saveSetup, toRows, type Figures } from './matchStore';
import { loadPointsTable } from './pointsTable';
import { archive, create, get, listMatches, update } from './repo';
import { deleteDb, getDb } from './schema';
import { makeFixtures, saveTournament } from './tournaments';

beforeEach(async () => { await deleteDb(); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

/** A league of 1 over with three teams of two players, and its fixtures. */
async function league() {
  const teams: string[] = [], players = new Map<string, string[]>();
  for (const name of ['Ants', 'Bees', 'Cats']) {
    const { id } = await create('teams', { name, shortName: 'TM', colour: '#112233', logoPath: null });
    const xi: string[] = [];
    for (const n of ['One', 'Two']) xi.push((await create('players', { fullName: `${name} ${n}`, shortName: null, role: 'batter', batHand: 'right', bowlStyle: 'none', jersey: null, photoPath: null })).id);
    teams.push(id);
    players.set(id, xi);
  }
  const cup = await saveTournament(null, { name: 'Cup', startsOn: '2027-01-10', endsOn: null, ballType: 'tennis', overs: 1, pointsWin: 3, pointsTie: 1, pointsNr: 1 }, teams);
  await makeFixtures(cup, false);
  return { cup, teams, players };
}

async function act(id: string, make: (s: State) => EventDraft[]) {
  const s = (await loadMatch(id))!;
  await saveAction(id, s.version, { add: toRows(id, s.events, make(s.m)) });
}
const run = (runs: number, wicket = false) => (s: State) => {
  const inn = s.inn.at(-1)!;
  const ball: BallInput = { runs, extra: 'none', boundary: runs === 4 || runs === 6 };
  if (wicket) ball.wicket = { type: 'bowled', playerOut: s.cfg.teams[inn.bat].xi[inn.st!].id };
  return playBall(s, ball);
};

/** Plays the fixture of two teams. `first` bats and is all out for 6 after 2 balls; `second` makes 7 in 2 balls. */
async function play({ cup, players }: Awaited<ReturnType<typeof league>>, first: string, second: string) {
  const { id } = (await listMatches({ tournamentId: cup })).find((m) => [m.teamA, m.teamB].every((t) => t === first || t === second))!;
  const [xiA, xiB] = [players.get(first)!, players.get(second)!];
  await saveSetup(id, {
    teamA: first, teamB: second, xiA, xiB, overs: 1, ballType: 'tennis', ground: null, startsAt: null, tossWinner: first, tossDecision: 'bat',
    captainA: xiA[0], captainB: xiB[0], keeperA: xiA[0], keeperB: xiB[0],
  }, 'live');
  for (const [balls, bat] of [[[run(6), run(0, true)], xiA], [[run(6), run(1)], xiB]] as const) {
    const n = (await loadMatch(id))!.m.inn.length;
    await act(id, () => [
      { innings: n, kind: 'batter_in', payload: { player: bat[0], end: 'striker' } },
      { innings: n, kind: 'batter_in', payload: { player: bat[1], end: 'non_striker' } },
    ]);
    await act(id, (s) => setBowler(s, s.cfg.teams[s.inn.at(-1)!.bowl].xi[0].id));
    for (const b of balls) await act(id, b);
  }
  expect(await get('matches', id)).toMatchObject({ status: 'completed', result: { kind: 'win', winner: second } });
  return id;
}

describe('the points table from the stored balls', () => {
  it('counts finished matches only, a rename changes nothing, and Undo takes the match out (AC-113)', async () => {
    const l = await league(), [ants, bees, cats] = l.teams;
    expect(await loadPointsTable(l.cup)).toMatchObject({ finished: 0, rows: [{ teamId: ants }, { teamId: bees }, { teamId: cats }] });
    const id = await play(l, ants, cats);
    await update('teams', cats, { name: 'Tigers' });
    await archive('teams', ants);
    // Ants 6 all out: 6 balls count = 6.000. Cats 7 in 2 balls = 21.000. Bees have not played.
    expect(await loadPointsTable(l.cup)).toEqual({ finished: 1, rows: [
      { teamId: cats, p: 1, w: 1, l: 0, t: 0, nr: 0, pts: 3, nrr: 15 },
      { teamId: bees, p: 0, w: 0, l: 0, t: 0, nr: 0, pts: 0, nrr: null },
      { teamId: ants, p: 1, w: 0, l: 1, t: 0, nr: 0, pts: 0, nrr: -15 },
    ] });
    const s = (await loadMatch(id))!;
    await saveAction(id, s.version, { undo: undoEvents(s.events)[0].id });
    expect(await loadPointsTable(l.cup)).toMatchObject({ finished: 0 });
    await archive('tournaments', l.cup);
    expect(await loadPointsTable(l.cup)).toBeNull();
    expect(await loadPointsTable(crypto.randomUUID())).toBeNull();
  });

  it('reads the figures saved with the last ball, and replays the balls when they are missing or old', async () => {
    const l = await league(), id = await play(l, l.teams[0], l.teams[1]), db = getDb();
    const table = await loadPointsTable(l.cup), key = `figures:${id}`, saved = (await db.meta.get(key))!;
    expect(saved.value).toEqual({ v: FIGURES_VERSION, rev: (await get('matches', id))!.rev, result: { kind: 'win', winner: l.teams[1], text: 'Bees won by 1 wicket' }, innings: [{ team: l.teams[0], runs: 6, balls: 6 }, { team: l.teams[1], runs: 7, balls: 2 }] });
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
    const s = (await loadMatch(id))!;
    await saveAction(id, s.version, { undo: undoEvents(s.events)[0].id }); // Bees are 6 for 0 again, Ants made 6
    await act(id, run(0, true));
    expect(await get('matches', id)).toMatchObject({ result: { kind: 'tie' } });
    // Both made 6 and were all out: 6.000 each.
    const row = { p: 1, w: 0, l: 0, t: 1, nr: 0, pts: 1, nrr: 0 };
    expect(await loadPointsTable(l.cup)).toMatchObject({ finished: 1, rows: [{ teamId: ants, ...row }, { teamId: bees, ...row }, { p: 0 }] });
  });

  it.each(['completed', 'abandoned'] as const)('a stored no result with status %s counts as NR without its balls (AC-20)', async (status) => {
    const l = await league(), id = (await listMatches({ tournamentId: l.cup }))[0].id;
    await update('matches', id, { status, result: { kind: 'no_result', reason: 'Rain' } });
    const table = (await loadPointsTable(l.cup))!;
    expect('rows' in table && table.rows.map((r) => [r.p, r.nr, r.pts, r.nrr])).toEqual([[1, 1, 1, null], [1, 1, 1, null], [0, 0, 0, null]]);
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
    await db.matches.put({ ...good, teamA: crypto.randomUUID() });
    await refused('not in the tournament');
    await db.matches.put({ ...good, result: { kind: 'walk_over', winner: bees, reason: 'Late' } });
    await refused('did not play the match');
    expect(await loadPointsTable(l.cup)).toMatchObject({ finished: 2 });
    await db.meta.clear();
    const [, ball] = (await db.matchEvents.where('matchId').equals(id).toArray()).filter((e) => e.kind === 'ball');
    await db.matchEvents.delete(ball.id);
    await refused('event');
  });
});
