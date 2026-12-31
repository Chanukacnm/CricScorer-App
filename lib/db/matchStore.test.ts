import { beforeEach, describe, expect, it } from 'vitest';
import { bringIn, penalty, playBall, refuseWicket, retire, setBowler, undoEvents } from '../domain/actions';
import { calc, cardText } from '../domain/engine';
import * as v1 from '../domain/scoring';
import { newMatch, sampleMatch } from '../domain/scoring';
import { loadLegacyMatch, saveLegacyMatch, StaleMatchError } from './legacy';
import { loadMatch, saveAction, saveSetup, toRows, type MatchSetup, type StoredMatch } from './matchStore';
import { archive, create, listMatches, update } from './repo';
import { deleteDb, getDb } from './schema';
import { makeFixtures, saveTournament } from './tournaments';

beforeEach(() => deleteDb());

const open = async () => { const id = await saveLegacyMatch(sampleMatch()); return { id, was: (await loadMatch(id))! }; };
const ball = (id: string, s: StoredMatch, runs: number) =>
  ({ add: toRows(id, s.events, playBall(s.m, { runs, extra: 'none', boundary: runs === 4 })) });
/** Everything a save can write. */
const rows = async () => { const db = getDb(); return Promise.all([db.matchEvents.toArray(), db.matches.toArray(), db.outbox.toArray()]); };

describe('AC-68: load and save one action', () => {
  it('opens a match saved by the old code with the same score', async () => {
    const { id, was } = await open();
    const old = (await loadLegacyMatch(id))!;
    expect(was.version).toBe(old.version);
    const figures = (c: { tot: number; wk: number; legal: number }) => [c.tot, c.wk, c.legal];
    expect(was.m.inn.map((_, k) => figures(calc(was.m, k)))).toEqual(old.m.inn.map((_, k) => figures(v1.calc(old.m, k))));
    expect(cardText(was.m)).toBe(v1.cardText(old.m));
    expect(was.m.inn.map((i) => [i.st, i.ns, i.bw])).toEqual(old.m.inn.map((i) => [i.st, i.ns, i.bw]));
  });

  it('adds only the event of the tap, with its outbox row, and no match row', async () => {
    const { id, was } = await open();
    const [ev, matches, out] = await rows();
    const change = ball(id, was, 4);
    const version = await saveAction(id, was.version, change);
    const [ev2, matches2, out2] = await rows();
    expect(ev2).toHaveLength(ev.length + 1);
    expect(ev2.filter((e) => !ev.some((o) => o.id === e.id))).toEqual(change.add);
    expect(ev2.filter((e) => ev.some((o) => o.id === e.id))).toEqual(ev);
    expect(matches2).toEqual(matches);
    expect(out2.slice(out.length).map((o) => [o.table, o.id, o.op])).toEqual([['matchEvents', change.add[0].id, 'upsert']]);
    expect((await loadMatch(id))!.version).toBe(version);
  });

  it('undo marks only the events of the last action, and the next ball goes after them', async () => {
    const { id, was } = await open();
    const [ev] = await rows();
    await saveAction(id, was.version, ball(id, was, 4));
    const now = (await loadMatch(id))!;
    const last = undoEvents(now.events);
    await saveAction(id, now.version, { undo: last[0].id });
    const [ev2] = await rows();
    expect(ev2.filter((e) => e.deletedAt !== null).map((e) => e.id)).toEqual(last.map((e) => e.id));
    expect(ev2.filter((e) => e.deletedAt === null)).toEqual(ev);
    const back = (await loadMatch(id))!;
    expect(back.m).toEqual(was.m);
    await saveAction(id, back.version, ball(id, back, 1));
    expect((await loadMatch(id))!.events.map((e) => e.seq)).toEqual([...now.events.map((e) => e.seq), now.events.length]);
  });

  it('writes the result with the last ball, and Undo opens the match again', async () => {
    const teams = { A: { name: 'Reds', pl: ['Ann', 'Bob'] }, B: { name: 'Blues', pl: ['Cat', 'Dan'] } };
    const id = await saveLegacyMatch(newMatch({ teams, overs: 1, first: 'A' }));
    const step = async (make: (s: StoredMatch) => Parameters<typeof saveAction>[2]) => {
      const s = (await loadMatch(id))!;
      await saveAction(id, s.version, make(s));
    };
    const out = (s: StoredMatch) => {
      const inn = s.m.inn.at(-1)!, player = s.m.cfg.teams[inn.bat].xi[inn.st!].id;
      return { add: toRows(id, s.events, playBall(s.m, { runs: 0, extra: 'none', boundary: false, wicket: { type: 'bowled', playerOut: player } })) };
    };
    const bowl = (s: StoredMatch) => ({ add: toRows(id, s.events, setBowler(s.m, s.m.cfg.teams[s.m.inn.at(-1)!.bowl].xi[0].id)) });
    await step(bowl);
    await step((s) => ball(id, s, 4));
    await step(out);
    const [a, b] = (await loadMatch(id))!.m.cfg.teams.B.xi;
    await step((s) => ({ add: toRows(id, s.events, [
      { innings: 2, kind: 'batter_in', payload: { player: a.id, end: 'striker' } },
      { innings: 2, kind: 'batter_in', payload: { player: b.id, end: 'non_striker' } },
    ]) }));
    await step(bowl);
    await step(out);
    const match = async () => { const m = (await getDb().matches.get(id))!; return [m.status, m.result && 'text' in m.result && m.result.text]; };
    expect(await match()).toEqual(['completed', 'Reds won by 4 runs']);
    await step((s) => ({ undo: undoEvents(s.events)[0].id }));
    expect(await match()).toEqual(['live', null]);
  });
});

describe('AC-15, AC-144: penalty and retirement at save', () => {
  it('ends the match with penalty runs, keeps its figures, and Undo opens it again', async () => {
    const teams = { A: { name: 'Reds', pl: ['Ann', 'Bob'] }, B: { name: 'Blues', pl: ['Cat', 'Dan'] } };
    const id = await saveLegacyMatch(newMatch({ teams, overs: 1, first: 'A' }));
    const step = async (make: (m: StoredMatch['m']) => Parameters<typeof toRows>[2]) => {
      const s = (await loadMatch(id))!;
      return saveAction(id, s.version, { add: toRows(id, s.events, make(s.m)) });
    };
    const match = async () => { const m = (await getDb().matches.get(id))!; return [m.status, m.result && 'text' in m.result && m.result.text]; };
    await step((m) => setBowler(m, m.cfg.teams.B.xi[0].id));
    await step((m) => playBall(m, { runs: 3, extra: 'none', boundary: false }));
    await step((m) => penalty(m, 'bowling'));
    await step((m) => retire(m, m.cfg.teams.A.xi[0].id, 'out')); // all out for 3, and Blues start with 5
    expect(await match()).toEqual(['completed', 'Blues won by 1 wicket']);
    expect((await getDb().meta.get(`figures:${id}`))?.value).toMatchObject({ innings: [{ runs: 3, balls: 6 }, { runs: 5, balls: 0 }] });
    const s = (await loadMatch(id))!;
    await saveAction(id, s.version, { undo: undoEvents(s.events)[0].id });
    expect(await match()).toEqual(['live', null]);
  });

  it('saves a match that ends without a ball', async () => {
    const teams = { A: { name: 'Reds', pl: ['Ann', 'Bob'] }, B: { name: 'Blues', pl: ['Cat', 'Dan'] } };
    const id = await saveLegacyMatch(newMatch({ teams, overs: 1, first: 'A' }));
    for (const make of [(m: StoredMatch['m']) => penalty(m, 'bowling'), (m: StoredMatch['m']) => retire(m, m.cfg.teams.A.xi[0].id, 'out')]) {
      const s = (await loadMatch(id))!;
      await saveAction(id, s.version, { add: toRows(id, s.events, make(s.m)) });
    }
    expect((await getDb().matches.get(id))?.status).toBe('completed');
    expect((await getDb().meta.get(`figures:${id}`))?.value).toMatchObject({ at: (await loadMatch(id))!.events[0].createdAt });
  });

  it('refuses a retirement of a player who is not in, and an early end of the innings', async () => {
    const { id, was } = await open();
    const before = await rows(), inn = was.m.inn[1], who = was.m.cfg.teams[inn.bat].xi.find((_, i) => i !== inn.st && i !== inn.ns)!.id;
    const save = (draft: Parameters<typeof toRows>[2][0]) => saveAction(id, was.version, { add: toRows(id, was.events, [draft]) });
    await expect(save({ innings: 2, kind: 'retire', payload: { player: who, mode: 'hurt' } })).rejects.toThrow(/not at the crease/);
    await expect(save({ innings: 2, kind: 'innings_end', payload: {} })).rejects.toThrow(/another batter can come in/);
    // SR-25, SR-26
    await expect(save({ innings: 2, kind: 'reduce', payload: { innings: 2, overs: 50 } })).rejects.toThrow(/less than/);
    await expect(save({ innings: 2, kind: 'reduce', payload: { innings: 1, overs: 1 } })).rejects.toThrow(/innings that is open/);
    await expect(save({ innings: 2, kind: 'reduce', payload: { innings: 2, overs: 1, revisedTarget: 1000 } })).rejects.toThrow();
    await expect(save({ innings: 2, kind: 'result_override', payload: { kind: 'no_result', reason: 'Rain', winner: who } as never })).rejects.toThrow();
    expect(await rows()).toEqual(before);
  });
});

describe('AC-89: a refused save writes nothing', () => {
  it('refuses a ball and an undo made before another tab saved', async () => {
    const { id, was } = await open();
    await saveAction(id, was.version, ball(id, was, 1));
    const before = await rows();
    await expect(saveAction(id, was.version, ball(id, was, 4))).rejects.toThrow(StaleMatchError);
    await expect(saveAction(id, was.version, { undo: undoEvents(was.events)[0].id })).rejects.toThrow(StaleMatchError);
    expect(await rows()).toEqual(before);
  });

  it('keeps no row of an action that fails after its first event was written', async () => {
    const { id, was } = await open();
    const before = await rows();
    const [good] = ball(id, was, 1).add;
    // The second event has a correct form, but the engine cannot score it.
    const bad = toRows(id, [...was.events, good], [{ innings: 1, kind: 'swap', payload: {} }]);
    await expect(saveAction(id, was.version, { add: [good, ...bad] })).rejects.toThrow(/is for innings 1/);
    expect(await rows()).toEqual(before);
  });

  it('refuses rows out of order, of another match, or already deleted, and an undo of an older event', async () => {
    const { id, was } = await open();
    const before = await rows();
    const [row] = ball(id, was, 1).add;
    for (const wrong of [{ seq: row.seq + 1 }, { seq: 0 }, { matchId: crypto.randomUUID() }, { deletedAt: row.createdAt }])
      await expect(saveAction(id, was.version, { add: [{ ...row, ...wrong }] })).rejects.toThrow(/not the next event/);
    await expect(saveAction(id, was.version, { undo: was.events[0].id })).rejects.toThrow(/only the last action/);
    expect(await rows()).toEqual(before);
  });

  it('refuses a wicket that cannot happen, also when the action did not check it (AC-91)', async () => {
    const { id, was } = await open();
    const before = await rows();
    const [row] = ball(id, was, 0).add;
    if (row.kind !== 'ball') throw new Error('not a ball');
    const inn = was.m.inn[1], other = was.m.cfg.teams[inn.bat].xi.find((p) => p.id !== row.payload.striker && p.id !== row.payload.nonStriker)!.id;
    const out = (over: object, wicket: object) => ({ add: [{ ...row, payload: { ...row.payload, ...over, wicket: { type: 'caught' as const, playerOut: row.payload.striker, ...wicket } } }] });
    for (const [over, wicket, why] of [
      [{ extra: 'nb' }, {}, /on this delivery/],
      [{}, { playerOut: row.payload.nonStriker }, /only be run out/],
      [{ runs: 2 }, {}, /only for a run out/],
      [{}, { type: 'lbw', fielder: row.payload.bowler }, /no fielder/],
      [{}, { fielder: row.payload.bowler }, /Caught and bowled/],
      [{}, { fielder: other }, /not in the playing XI/],
      [{}, { type: 'run_out', playerOut: other }, /not at the crease/],
    ] as const) await expect(saveAction(id, was.version, out(over, wicket))).rejects.toThrow(why);
    expect(await rows()).toEqual(before);
    await saveAction(id, was.version, out({}, {}));
  });

  it('refuses another wicket than a run out on a free hit, also in the same save as the no ball (AC-17, AC-91)', async () => {
    const { id, was } = await open();
    const kind = (s: StoredMatch, extra: 'nb' | 'wd') => toRows(id, s.events, playBall(s.m, { runs: 0, extra, boundary: false }));
    const [row] = ball(id, was, 0).add, noBall = kind(was, 'nb');
    if (row.kind !== 'ball') throw new Error('not a ball');
    const out = (seq: number, type: 'bowled' | 'run_out') => ({ ...row, id: crypto.randomUUID(), seq, payload: { ...row.payload, wicket: { type, playerOut: row.payload.striker } } });
    let before = await rows();
    await expect(saveAction(id, was.version, { add: [...noBall, out(row.seq + 1, 'bowled')] })).rejects.toThrow(/On a free hit/);
    expect(await rows()).toEqual(before);
    await saveAction(id, was.version, { add: noBall });
    const free = (await loadMatch(id))!;
    await saveAction(id, free.version, { add: kind(free, 'wd') });
    const now = (await loadMatch(id))!;
    before = await rows();
    await expect(saveAction(id, now.version, { add: [out(row.seq + 2, 'bowled')] })).rejects.toThrow(/On a free hit/);
    expect(await rows()).toEqual(before);
    await saveAction(id, now.version, { add: [out(row.seq + 2, 'run_out')] });
  });

  it('refuses a new event with the id of another one: it would replace that ball (SR-24)', async () => {
    const { id, was } = await open(), [row] = ball(id, was, 0).add;
    const before = await rows();
    await expect(saveAction(id, was.version, { add: [row, { ...row, seq: row.seq + 1 }] })).rejects.toThrow(/id of another event/);
    await expect(saveAction(id, was.version, { add: [{ ...row, id: was.events[0].id }] })).rejects.toThrow(/id of another event/);
    expect(await rows()).toEqual(before);
  });

  it('keeps the note of a ball, and refuses one of more than 140 characters (AC-75)', async () => {
    const { id, was } = await open();
    const noted = (commentary: string) => ({ add: toRows(id, was.events, playBall(was.m, { runs: 1, extra: 'none', boundary: false, commentary })) });
    const before = await rows();
    await expect(saveAction(id, was.version, noted('x'.repeat(141)))).rejects.toThrow(/commentary/);
    expect(await rows()).toEqual(before);
    await saveAction(id, was.version, noted('x'.repeat(140)));
    expect((await loadMatch(id))!.m.inn[1].ev.at(-1)!.note).toBe('x'.repeat(140));
  });

  it('opens, scores and undoes a match with an older wicket that is refused now (AC-91)', async () => {
    const { id, was } = await open();
    const [row] = ball(id, was, 0).add;
    if (row.kind !== 'ball') throw new Error('not a ball');
    const older = { ...row, payload: { ...row.payload, extra: 'wd' as const, wicket: { type: 'bowled' as const, playerOut: row.payload.striker } } };
    expect(() => refuseWicket(older.payload, false)).toThrow();
    await getDb().matchEvents.put(older);
    const now = (await loadMatch(id))!, inn = now.m.inn[1];
    expect(inn.wk).toBe(was.m.inn[1].wk + 1);
    const next = calc(now.m, 1).B.find((x) => !x.in)!.id;
    await saveAction(id, now.version, { add: toRows(id, now.events, bringIn(now.m, next)) });
    const ready = (await loadMatch(id))!;
    await saveAction(id, ready.version, ball(id, ready, 1));
    const scored = (await loadMatch(id))!;
    expect(scored.m.inn[1].tot).toBe(inn.tot + 1);
    await saveAction(id, scored.version, { undo: undoEvents(scored.events)[0].id });
    expect((await loadMatch(id))!.m).toEqual(ready.m);
  });
});

describe('match setup', () => {
  /** Two teams with two players each. No captain, keeper or toss yet. */
  async function twoTeams(): Promise<MatchSetup> {
    const team = (name: string, shortName: string) => create('teams', { name, shortName, colour: '#1e88e5', logoPath: null });
    const player = (fullName: string) => create('players', { fullName, shortName: null, role: 'batter', batHand: 'right', bowlStyle: 'none', jersey: null, photoPath: null });
    const [a, b, p1, p2, q1, q2] = [await team('Reds', 'RED'), await team('Blues', 'BLU'), await player('Ann'), await player('Bob'), await player('Cat'), await player('Dan')];
    return {
      teamA: a.id, teamB: b.id, xiA: [p1.id, p2.id], xiB: [q1.id, q2.id], overs: 5, ballType: 'tennis', ground: null, startsAt: null,
      tossWinner: null, tossDecision: null, captainA: null, captainB: null, keeperA: null, keeperB: null,
    };
  }
  const done = (s: MatchSetup): MatchSetup => ({ ...s, tossWinner: s.teamA, tossDecision: 'bowl', captainA: s.xiA[0], keeperA: s.xiA[1], captainB: s.xiB[0], keeperB: s.xiB[0] });

  it('is saved for later, then started once; the toss decides who bats (AC-10, AC-70)', async () => {
    const s = await twoTeams();
    const id = await saveSetup(null, { ...s, xiA: [], xiB: [] }, 'scheduled');
    expect(await getDb().matches.get(id)).toMatchObject({ status: 'scheduled', xiA: [], tossWinner: null });
    expect(await saveSetup(id, done(s), 'live')).toBe(id);
    const { m } = (await loadMatch(id))!;
    for (const part of [{ xiA: [s.xiA[0]], keeperA: null }, { xiB: [], captainB: null, keeperB: null }, { tossWinner: null }, { tossDecision: null }])
      await expect(saveSetup(null, { ...done(s), ...part }, 'live')).rejects.toThrow('before you start');
    expect([m.inn[0].bat, m.cfg.toss, m.cfg.teams.A.keeper]).toEqual(['B', { winner: 'A', decision: 'bowl' }, s.xiA[1]]);
    const before = await rows();
    await expect(saveSetup(id, done(s), 'live')).rejects.toThrow('already started');
    await expect(saveSetup(crypto.randomUUID(), done(s), 'live')).rejects.toThrow('already started or removed');
    expect(await rows()).toEqual(before);
  });

  it('AC-90 (SR-23): the save refuses a match that breaks a rule, new or changed, and writes nothing', async () => {
    const s = done(await twoTeams()), saved = await saveSetup(null, s, 'scheduled'), before = await rows();
    const wrong: [Partial<MatchSetup>, string][] = [
      [{ teamB: s.teamA }, 'two different teams'],
      [{ xiA: [...s.xiA, s.xiA[0]] }, 'only once'],
      [{ xiB: [...s.xiB, s.xiA[0]] }, 'only once'],
      ...(['captainA', 'keeperA'] as const).map((f): [Partial<MatchSetup>, string] => [{ [f]: s.xiB[0] }, 'must be in the playing XI']),
      ...(['captainB', 'keeperB'] as const).map((f): [Partial<MatchSetup>, string] => [{ [f]: s.xiA[0] }, 'must be in the playing XI']),
      [{ tossWinner: crypto.randomUUID() }, 'toss winner'],
    ];
    for (const [patch, why] of wrong) {
      await expect(saveSetup(null, { ...s, ...patch }, 'live'), why).rejects.toThrow(why);
      await expect(saveSetup(saved, { ...s, ...patch }, 'live'), why).rejects.toThrow(why);
      await expect(update('matches', saved, patch), why).rejects.toThrow(why);
    }
    expect(await rows()).toEqual(before);
  });

  it('SR-30: a fixture keeps the overs, ball type and teams of its tournament', async () => {
    const s = done(await twoTeams());
    const team = async (name: string) => (await create('teams', { name, shortName: 'TM', colour: '#1e88e5', logoPath: null })).id;
    const third = await team('Greens'), outside = await team('Greys');
    const cup = await saveTournament(null, {
      name: 'Cup', format: 'league', startsOn: '2027-01-10', endsOn: null, ballType: 'tennis', overs: 5, pointsWin: 2, pointsTie: 1, pointsNr: 1,
    }, [s.teamA, s.teamB, third]);
    await makeFixtures(cup, false);
    const { id, round } = (await listMatches({ tournamentId: cup }))[0];
    const before = await rows();
    const alone = { xiB: [], captainB: null, keeperB: null };
    for (const [patch, why] of [
      [{ overs: 6 }, 'sets the overs'], [{ ballType: 'leather' }, 'sets the overs'],
      [{ ...alone, teamB: outside }, 'in the tournament'], [{ ...alone, teamB: crypto.randomUUID() }, 'in the tournament'],
      [{ xiA: [], captainA: null, keeperA: null, tossWinner: null, tossDecision: null, teamA: outside }, 'in the tournament'],
    ] as [Partial<MatchSetup>, string][]) await expect(saveSetup(id, { ...s, ...patch }, 'scheduled'), why).rejects.toThrow(why);
    expect(await rows()).toEqual(before);

    await saveSetup(id, { ...s, ...alone, teamB: third, ground: 'Main Park' }, 'scheduled');
    await saveSetup(id, s, 'live');
    expect(await getDb().matches.get(id)).toMatchObject({ status: 'live', tournamentId: cup, stage: 'league', round, teamA: s.teamA, teamB: s.teamB });

    const next = (await listMatches({ tournamentId: cup, status: 'scheduled' }))[0].id;
    await archive('tournaments', cup);
    const after = await rows();
    for (const status of ['live', 'scheduled'] as const) await expect(saveSetup(next, s, status)).rejects.toThrow('was archived');
    expect(await rows()).toEqual(after);
  });

  it('an old match that breaks a rule can still be finished', async () => {
    const s = await twoTeams(), id = await saveSetup(null, done(s), 'live');
    const row = (await getDb().matches.get(id))!;
    await getDb().matches.put({ ...row, xiB: [s.xiB[0], s.xiA[0]] }); // M1 could store a player on both sides
    expect((await update('matches', id, { status: 'completed', result: { kind: 'tie', text: 'Match tied' } })).status).toBe('completed');
  });
});
