import { startSuperOver, stopMatch } from '../domain/actions';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, matchOf, newCup, play, run, setupOf, start, superOver, undo } from './__tests__/kit';
import { chooseWinner, makeDraw, swapTeams } from './knockout';
import { loadMatch, saveAction, saveSetup, type MatchSetup } from './matchStore';
import { archive, get, listMatches, RecordNotFoundError, update } from './repo';
import { deleteDb, getDb } from './schema';
import type { EventDraft } from '../domain/types';
import { loadTournament, makeFixtures, removeFixtures, saveTournament, TournamentRuleError } from './tournaments';

beforeEach(deleteDb);
afterEach(deleteDb);

/** A knockout with its draw: Ants (seed 1) v Dogs, Bees v Cats. */
async function knockout(names = ['Ants', 'Bees', 'Cats', 'Dogs']) {
  const k = await newCup('knockout', names);
  await makeDraw(k.cup, k.teams);
  return k;
}
const list = async (cup: string) => (await listMatches({ tournamentId: cup })).sort((a, b) => a.round! - b.round! || a.bracketSlot! - b.bracketSlot!);
/** The matches as [round, place, team, team], with the teams by their place in `teams`. */
const pairs = async ({ cup, teams }: { cup: string; teams: string[] }) => (await list(cup)).map((m) => [m.round, m.bracketSlot, teams.indexOf(m.teamA), teams.indexOf(m.teamB)]);
const stored = async () => {
  const db = getDb();
  return Promise.all([db.tournaments.toArray(), db.tournamentTeams.toArray(), db.matches.toArray(), db.matchEvents.toArray(), db.outbox.count()]);
};
async function refused(work: () => Promise<unknown>, why: string | (new (...a: never[]) => Error)) {
  const before = await stored();
  await expect(work()).rejects.toThrow(why);
  expect(await stored()).toEqual(before);
}

describe('the draw (AC-117)', () => {
  it('stores the seeds and makes each match whose two teams are known', async () => {
    const k = await knockout(['Ants', 'Bees', 'Cats', 'Dogs', 'Eels']);
    expect((await loadTournament(k.cup))?.draw).toEqual(k.teams);
    expect(await pairs(k)).toEqual([[1, 1, 3, 4], [2, 1, 1, 2]]);
    for (const m of await list(k.cup)) expect(m).toMatchObject({ stage: 'knockout', status: 'scheduled', overs: 1, ballType: 'tennis', xiA: [], result: null });
  });

  it('is removed and made again until a match starts', async () => {
    const k = await knockout();
    await removeFixtures(k.cup);
    await makeDraw(k.cup, [...k.teams].reverse());
    expect(await pairs(k)).toEqual([[1, 0, 3, 0], [1, 1, 2, 1]]);
    await start(k, k.teams[3], k.teams[0]);
    await refused(() => removeFixtures(k.cup), 'A match has started');
  });

  it('is refused for wrong teams, a league, or a second time, and all or nothing is stored', async () => {
    const k = await newCup('knockout', ['Ants', 'Bees', 'Cats']), [a, b, c] = k.teams;
    for (const wrong of [[a, b], [a, b, b], [a, b, crypto.randomUUID()], [a, b, c, crypto.randomUUID()]]) await refused(() => makeDraw(k.cup, wrong), 'The teams of this tournament have changed');
    await refused(() => makeFixtures(k.cup, false), 'The format of this tournament has changed');
    const fail = () => { throw new Error('disk full'); };
    getDb().matches.hook('creating', fail);
    await refused(() => makeDraw(k.cup, k.teams), 'disk full');
    getDb().matches.hook('creating').unsubscribe(fail);
    const taps = await Promise.allSettled([makeDraw(k.cup, k.teams), makeDraw(k.cup, [c, b, a])]);
    expect(taps.map((t) => t.status)).toEqual(['fulfilled', 'rejected']);
    expect(await pairs(k)).toEqual([[1, 1, 1, 2]]);
    const { tournament: t } = (await loadTournament(k.cup))!, { name, startsOn, endsOn, ballType, overs, pointsWin, pointsTie, pointsNr } = t;
    await refused(() => saveTournament(k.cup, { name, startsOn, endsOn, ballType, overs, pointsWin, pointsTie, pointsNr, format: 'league' }, k.teams), 'The format, groups, teams, overs');
    await removeFixtures(k.cup);
    await saveTournament(k.cup, { name, startsOn, endsOn, ballType, overs, pointsWin, pointsTie, pointsNr, format: 'league' }, k.teams);
    await refused(() => makeDraw(k.cup, k.teams), 'The format of this tournament has changed');
    await archive('tournaments', k.cup);
    await refused(() => makeDraw(k.cup, k.teams), RecordNotFoundError);
  });
});

describe('two teams change places (AC-122, AC-123, AC-124, SR-33)', () => {
  const swap = async (cup: string, one: string, two: string) => swapTeams(cup, (await loadTournament(cup))!.draw, one, two);
  it('also when one has a bye; dates stay, and players and toss only where the teams stay', async () => {
    // Ants, Bees and Cats have a bye: Dogs v Eels in round 1, Bees v Cats in round 2.
    const k = await knockout(['Ants', 'Bees', 'Cats', 'Dogs', 'Eels']), [ants, bees, cats, dogs, eels] = k.teams;
    const set = async (x: string, y: string, ground: string) => {
      const m = await matchOf(k.cup, x, y), [xiA, xiB] = [k.players.get(m.teamA)!, k.players.get(m.teamB)!];
      const setup: MatchSetup = { ...setupOf(m), ground, startsAt: '2027-01-20T10:00:00.000Z', xiA, xiB, captainA: xiA[0], captainB: xiB[0], keeperA: xiA[0], keeperB: xiB[0], tossWinner: x, tossDecision: 'bat' };
      await saveSetup(m.id, setup, 'scheduled');
      return { id: m.id, setup };
    };
    const first = await set(dogs, eels, 'Main Park'), second = await set(bees, cats, 'Lake Side');
    await swap(k.cup, eels, ants);
    expect((await loadTournament(k.cup))!.draw).toEqual([eels, bees, cats, dogs, ants]);
    expect(await pairs(k)).toEqual([[1, 1, 3, 0], [2, 1, 1, 2]]);
    const cleared = { startsAt: '2027-01-20T10:00:00.000Z', status: 'scheduled', xiA: [], xiB: [], captainA: null, captainB: null, keeperA: null, keeperB: null, tossWinner: null, tossDecision: null };
    expect(await get('matches', first.id)).toMatchObject({ ...cleared, ground: 'Main Park' });
    expect(await get('matches', second.id)).toMatchObject(second.setup);
    await swap(k.cup, bees, dogs); // both have a match
    expect(await pairs(k)).toEqual([[1, 1, 1, 0], [2, 1, 3, 2]]);
    expect(await get('matches', second.id)).toMatchObject({ ...cleared, ground: 'Lake Side' });
    await start(k, bees, ants);
  });

  it('by their places, when a match still holds old teams after a walk-over was taken back', async () => {
    const k = await knockout(['Ants', 'Bees', 'Cats']), [ants, bees, cats] = k.teams, { id } = await matchOf(k.cup, bees, cats);
    await chooseWinner(id, cats);
    await chooseWinner(id, null);
    await swap(k.cup, ants, cats); // they are together in the waiting final
    expect((await loadTournament(k.cup))!.draw).toEqual([cats, bees, ants]);
    await chooseWinner(id, bees);
    expect(await pairs(k)).toEqual([[1, 1, 1, 0], [2, 0, 2, 1]]);
  });

  it('is refused, and all or nothing is stored', async () => {
    const k = await knockout(), [ants, bees, cats, dogs] = k.teams;
    for (const [x, y] of [[ants, ants], [ants, crypto.randomUUID()], [crypto.randomUUID(), ants]]) await refused(() => swap(k.cup, x, y), 'Choose two different teams');
    for (const [x, y] of [[ants, dogs], [cats, bees]]) await refused(() => swap(k.cup, x, y), 'play each other already');
    const fail = () => { throw new Error('disk full'); };
    getDb().matches.hook('updating', fail);
    await refused(() => swap(k.cup, ants, bees), 'disk full');
    getDb().matches.hook('updating').unsubscribe(fail);
    const { id } = await matchOf(k.cup, ants, dogs);
    await chooseWinner(id, ants);
    await refused(() => swap(k.cup, bees, dogs), 'A match has started or has a result');
    await chooseWinner(id, null);
    await start(k, bees, cats);
    await refused(() => swap(k.cup, ants, bees), 'A match has started or has a result');

    const other = await knockout(['Eels', 'Foxes', 'Goats', 'Hawks']);
    await removeFixtures(other.cup);
    await refused(() => swap(other.cup, other.teams[0], other.teams[1]), 'The draw has changed');
    const [eels, foxes, goats, hawks] = other.teams;
    await makeDraw(other.cup, other.teams);
    await swapTeams(other.cup, other.teams, eels, foxes);
    // The same swap from an old page would take the first one back.
    await refused(() => swapTeams(other.cup, [eels, foxes, goats, hawks], eels, foxes), 'The draw has changed');
    await archive('tournaments', other.cup);
    await refused(() => swapTeams(other.cup, other.teams, eels, foxes), RecordNotFoundError);
    const l = await newCup('league', ['Jays', 'Kites', 'Larks']);
    await makeFixtures(l.cup, false);
    await refused(() => swap(l.cup, l.teams[0], l.teams[1]), 'The draw has changed');
  });
});

describe('the winner moves on (AC-28)', () => {
  it('to the right place of the next round, when both winners are known', async () => {
    const k = await knockout(), [ants, bees, cats, dogs] = k.teams;
    await play(k, bees, cats);
    expect(await pairs(k)).toEqual([[1, 0, 0, 3], [1, 1, 1, 2]]);
    await play(k, ants, dogs, 4); // the side that bats first wins
    expect(await pairs(k)).toEqual([[1, 0, 0, 3], [1, 1, 1, 2], [2, 0, 0, 2]]);
    await play(k, ants, cats);
    expect(await list(k.cup)).toHaveLength(3);
  });

  it('by walk-over, which can be taken back (AC-120)', async () => {
    const k = await knockout(['Ants', 'Bees', 'Cats']), [ants, bees, cats] = k.teams, { id } = await matchOf(k.cup, bees, cats);
    await chooseWinner(id, cats);
    expect(await get('matches', id)).toMatchObject({ status: 'completed', result: { kind: 'walk_over', winner: cats, reason: 'Cats won by walk-over' } });
    expect(await pairs(k)).toEqual([[1, 1, 1, 2], [2, 0, 0, 2]]);
    await refused(() => chooseWinner(id, bees), 'has started or has a result already');
    await chooseWinner(id, null);
    expect(await get('matches', id)).toMatchObject({ status: 'scheduled', result: null });
    await chooseWinner(id, bees);
    expect(await pairs(k)).toEqual([[1, 1, 1, 2], [2, 0, 0, 1]]);
    await chooseWinner((await matchOf(k.cup, ants, bees)).id, ants);
    await refused(() => chooseWinner(id, null), 'The next match of the winner has started');
  });

  it('after a tie only when it is chosen, and it can be chosen again (AC-118, AC-120)', async () => {
    const k = await knockout(['Ants', 'Bees', 'Cats']), [ants, bees, cats] = k.teams, id = await play(k, bees, cats, 6);
    expect(await list(k.cup)).toHaveLength(1);
    await chooseWinner(id, bees);
    expect(await get('matches', id)).toMatchObject({ status: 'completed', result: { kind: 'tie', text: 'Match tied', through: bees } });
    expect((await loadMatch(id))!.m.result).toEqual({ kind: 'tie', text: 'Match tied' });
    await chooseWinner(id, null);
    expect((await get('matches', id))!.result).toEqual({ kind: 'tie', text: 'Match tied' });
    await chooseWinner(id, cats);
    expect(await pairs(k)).toEqual([[1, 1, 1, 2], [2, 0, 0, 2]]);
    await start(k, ants, cats);
    for (const t of [null, bees]) await refused(() => chooseWinner(id, t), 'The next match of the winner has started');
  });
});

describe('a stopped match in a knockout (AC-147)', () => {
  it.each(['no_result', 'abandoned'] as const)('%s: the scorer chooses who goes through, and the next start locks it', async (kind) => {
    const k = await knockout(['Ants', 'Bees', 'Cats']), [ants, bees, cats] = k.teams, id = await start(k, bees, cats);
    await act(id, (s) => stopMatch(s, kind, 'Rain'));
    expect(await list(k.cup)).toHaveLength(1);
    await chooseWinner(id, bees);
    expect(await get('matches', id)).toMatchObject({ status: 'abandoned', result: { kind, reason: 'Rain', through: bees } });
    await chooseWinner(id, null);
    expect((await get('matches', id))!.result).toEqual({ kind, reason: 'Rain' });
    await chooseWinner(id, cats);
    expect(await pairs(k)).toEqual([[1, 1, 1, 2], [2, 0, 0, 2]]);
    await start(k, ants, cats);
    await refused(() => chooseWinner(id, bees), 'The next match of the winner has started');
    await refused(() => undo(id), 'The next match of the winner has started');
  });
});

describe('a super over in a knockout (AC-151)', () => {
  it('takes back the choice after the tie, decides who goes through, and is refused after the next start', async () => {
    const k = await knockout(['Ants', 'Bees', 'Cats']), [ants, bees, cats] = k.teams, id = await play(k, bees, cats, 6);
    await chooseWinner(id, bees);
    await act(id, startSuperOver);
    expect(await get('matches', id)).toMatchObject({ status: 'live', result: null });
    await undo(id);
    expect((await get('matches', id))!.result).toEqual({ kind: 'tie', text: 'Match tied' });
    await superOver(id, 1);
    expect((await get('matches', id))!.result).toEqual({ kind: 'tie', text: 'Match tied, super over tied' });
    await superOver(id, 6); // Bees batted last, so Cats chase nothing: Bees 1, Cats 6
    expect(await get('matches', id)).toMatchObject({ status: 'completed', result: { kind: 'win', winner: cats } });
    expect(await pairs(k)).toEqual([[1, 1, 1, 2], [2, 0, 0, 2]]);
    await start(k, ants, cats);
    await refused(() => undo(id), 'The next match of the winner has started');

    const t = await knockout(['Dogs', 'Eels', 'Foxes']), tie = await play(t, t.teams[1], t.teams[2], 6);
    await chooseWinner(tie, t.teams[1]);
    await start(t, t.teams[0], t.teams[1]);
    await refused(() => act(tie, startSuperOver), 'The next match of the winner has started');
    expect((await get('matches', tie))!.result).toMatchObject({ kind: 'tie', through: t.teams[1] });
  });
});

it('one save that starts and finishes a super over stores the new result', async () => {
  const k = await knockout(['Ants', 'Bees']), [ants, bees] = k.teams, id = await play(k, ants, bees, 6);
  const [one, two] = [k.players.get(ants)!, k.players.get(bees)!];
  const side = (innings: number, bat: string[], bowler: string, last: object): EventDraft[] => [
    { innings, kind: 'batter_in', payload: { player: bat[0], end: 'striker' } }, { innings, kind: 'batter_in', payload: { player: bat[1], end: 'non_striker' } },
    { innings, kind: 'bowler_change', payload: { bowler } },
    { innings, kind: 'ball', payload: { runs: 0, extra: 'none', boundary: false, striker: bat[0], nonStriker: bat[1], bowler, ...last } },
  ];
  await act(id, (s) => [...startSuperOver(s), ...side(3, two, one[0], { wicket: { type: 'bowled', playerOut: two[0] } }), ...side(4, one, two[0], { runs: 1 })]);
  expect(await get('matches', id)).toMatchObject({ status: 'completed', result: { kind: 'win', winner: ants } });
});

describe('Undo of a result (AC-119)', () => {
  it('keeps the next match, but it cannot start, and another winner takes the place', async () => {
    const k = await knockout(['Ants', 'Bees', 'Cats']), [ants, bees, cats] = k.teams, id = await play(k, bees, cats);
    const next = await matchOf(k.cup, ants, cats), [xiA, xiB] = [k.players.get(ants)!, k.players.get(cats)!];
    const setup: MatchSetup = { ...setupOf(next), ground: 'Main Park', startsAt: '2027-01-20T10:00:00.000Z', xiA, xiB, captainA: xiA[0], captainB: xiB[0], keeperA: xiA[0], keeperB: xiB[0], tossWinner: ants, tossDecision: 'bat' };
    await saveSetup(next.id, setup, 'scheduled');
    await undo(id);
    await refused(() => saveSetup(next.id, setup, 'live'), 'An earlier match has no result now');
    await refused(() => chooseWinner(next.id, ants), 'An earlier match has no result now');
    // The same winner again: nothing of the next match is lost.
    await act(id, run(1));
    expect(await get('matches', next.id)).toMatchObject(setup);
    // Another result: the other team, and the players and toss are chosen again.
    await undo(id);
    await act(id, run(0, true));
    await chooseWinner(id, bees);
    expect(await get('matches', next.id)).toMatchObject({ teamA: ants, teamB: bees, ground: 'Main Park', startsAt: '2027-01-20T10:00:00.000Z', status: 'scheduled', xiA: [], xiB: [], captainA: null, keeperB: null, tossWinner: null, tossDecision: null });
    await start(k, ants, bees);
    await refused(() => undo(id), 'The next match of the winner has started');
  });

  it('is allowed in the final, and a match of an archived tournament can still be finished', async () => {
    const k = await knockout(['Ants', 'Bees', 'Cats']), [ants, bees, cats] = k.teams;
    await play(k, bees, cats);
    const final = await play(k, ants, cats);
    await undo(final);
    await act(final, run(1));
    const other = await knockout(['Eels', 'Foxes', 'Goats']), [, foxes, goats] = other.teams, semi = await play(other, foxes, goats, 6);
    await undo(semi);
    await archive('tournaments', other.cup);
    await act(semi, run(1));
    expect(await get('matches', semi)).toMatchObject({ status: 'completed', result: { kind: 'win', winner: goats } });
    expect(await list(other.cup)).toHaveLength(1); // nobody moves on
  });
});

describe('SR-32: only the bracket decides the teams', () => {
  it('the setup cannot change them, a walk-over takes no balls, and wrong winners are refused', async () => {
    const k = await knockout(), [ants, bees, cats, dogs] = k.teams, m = await matchOf(k.cup, ants, dogs);
    for (const patch of [{ teamB: cats }, { teamA: dogs, teamB: ants }]) await refused(() => saveSetup(m.id, { ...setupOf(m), ...patch }, 'scheduled'), 'The draw sets the teams');
    for (const t of [bees, crypto.randomUUID()]) await refused(() => chooseWinner(m.id, t), TournamentRuleError);
    await refused(() => chooseWinner(m.id, null), 'has started or has a result already');
    await refused(() => chooseWinner(crypto.randomUUID(), null), RecordNotFoundError);
    const live = await start(k, ants, dogs);
    await refused(() => chooseWinner(live, ants), 'has started or has a result already');
    const other = await start(k, bees, cats); // with players, so only the walk-over stops the balls
    await update('matches', other, { status: 'completed', result: { kind: 'walk_over', winner: bees, reason: 'Late' } });
    await refused(() => saveAction(other, 0, { add: [] }), 'decided by a walk-over');
  });

  it('a match that has not started takes no balls', async () => {
    const k = await knockout(['Ants', 'Bees']);
    await refused(async () => saveAction((await list(k.cup))[0].id, 0, { add: [] }), 'has not started');
  });

  it('a league match has no walk-over yet', async () => {
    const l = await newCup('league', ['Ants', 'Bees']);
    await makeFixtures(l.cup, false);
    await refused(async () => chooseWinner((await list(l.cup))[0].id, l.teams[0]), RecordNotFoundError);
  });
});
