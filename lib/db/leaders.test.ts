import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, matchOf, newCup, play, run, start, superOver, undo } from './__tests__/kit';
import { stopMatch } from '../domain/actions';
import { makeKnockout, setGroup } from './groups';
import { chooseWinner, makeDraw } from './knockout';
import { loadLeaders } from './leaders';
import { FIGURES_VERSION, type Figures } from './matchStore';
import { keepFigures } from './pointsTable';
import { archive, get, update } from './repo';
import { deleteDb, getDb } from './schema';
import { makeFixtures } from './tournaments';

beforeEach(async () => { await deleteDb(); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

/** A list as "place name figures". */
async function list(cup: string, key: 'runs' | 'best') {
  const all = (await loadLeaders(cup))!;
  if ('broken' in all) throw new Error('broken');
  return all.lists[key].rows.map((r) => `${r.place} ${all.people.get(r.id)!.fullName} ${r.text}`);
}

describe('the leaders from the stored balls (AC-133)', () => {
  it('counts finished matches only, follows a new name, and Undo takes the match out', async () => {
    const l = await newCup('league', ['Ants', 'Bees', 'Cats']), [ants, bees, cats] = l.teams;
    await makeFixtures(l.cup, false);
    expect(await loadLeaders(l.cup)).toMatchObject({ finished: 0, lists: { runs: { rows: [], more: 0 } } });
    const id = await play(l, ants, bees); // Ants One 6 and out, Bees One 7 not out
    await start(l, bees, cats); // in progress
    await update('players', l.players.get(ants)![0], { fullName: 'Asha' });
    await archive('players', l.players.get(bees)![0]);
    expect(await list(l.cup, 'runs')).toEqual(['1 Bees One 7 (2 balls)', '2 Asha 6 (2 balls)']);
    expect(await list(l.cup, 'best')).toEqual(['1 Bees One 1/6 (0.2 ov)']);
    await undo(id);
    expect(await loadLeaders(l.cup)).toMatchObject({ finished: 0, lists: { runs: { rows: [] } } });
    await act(id, (s) => stopMatch(s, 'no_result', 'Rain')); // AC-146: Bees One 6 not out
    expect(await list(l.cup, 'runs')).toEqual(['1 Bees One 6 (1 ball)', '2 Asha 6 (2 balls)']);
    await undo(id);
    await act(id, run(0, true)); // a tie: Bees One 6 and out
    expect(await list(l.cup, 'runs')).toEqual(['1 Asha 6 (2 balls)', '1 Bees One 6 (2 balls)']);
    await archive('tournaments', l.cup);
    expect(await loadLeaders(l.cup)).toBeNull();
  });

  it('leaves out the super over (AC-150)', async () => {
    const l = await newCup('league', ['Ants', 'Bees']);
    await makeFixtures(l.cup, false);
    const id = await play(l, l.teams[0], l.teams[1], 6), before = [await list(l.cup, 'runs'), await list(l.cup, 'best')];
    await superOver(id, 6);
    for (const lost of [false, true]) {
      if (lost) await getDb().meta.clear();
      expect([await list(l.cup, 'runs'), await list(l.cup, 'best')]).toEqual(before);
    }
  });

  it('adds group and knockout matches; a walk-over has no figures', async () => {
    const k = await newCup('groups_knockout', ['Ants', 'Bees', 'Cats', 'Dogs'], { groups: 2, qualifyPerGroup: 1 }), [ants, bees, cats, dogs] = k.teams;
    for (const [i, t] of k.teams.entries()) await setGroup(k.cup, t, i < 2 ? 1 : 2);
    await makeFixtures(k.cup, false);
    await play(k, ants, bees);
    await play(k, cats, dogs);
    await makeKnockout(k.cup, []);
    await play(k, bees, dogs);
    expect(await list(k.cup, 'runs')).toEqual(['1 Dogs One 14 (4 balls)', '2 Bees One 13 (4 balls)', '3 Ants One 6 (2 balls)', '3 Cats One 6 (2 balls)']);

    const w = await newCup('knockout', ['Eels', 'Foxes']);
    await makeDraw(w.cup, w.teams);
    await chooseWinner((await matchOf(w.cup, w.teams[0], w.teams[1])).id, w.teams[0]);
    expect(await loadLeaders(w.cup)).toMatchObject({ finished: 0, lists: { runs: { rows: [], more: 0 }, wickets: { rows: [] } } });
  });

  it('uses the saved figures, and replays the balls when they are missing or old', async () => {
    const l = await newCup('league', ['Ants', 'Bees']), db = getDb();
    await makeFixtures(l.cup, false);
    const id = await play(l, l.teams[0], l.teams[1]), all = await loadLeaders(l.cup), key = `figures:${id}`, { value } = (await db.meta.get(key))!;
    const balls = await db.matchEvents.toArray();
    await db.matchEvents.clear();
    expect(await loadLeaders(l.cup)).toEqual(all);
    await db.matchEvents.bulkAdd(balls);
    const { players, ...before } = value as { players: unknown }; // as version 1 saved them
    expect(players).toBeDefined();
    await db.meta.put({ key, value: { ...before, v: 1 } });
    expect(await loadLeaders(l.cup)).toEqual(all);
    // Figures of another state of the match are not used.
    const wrong = { ...(value as Figures), players: { bat: [], bowl: [], field: [] } };
    for (const old of [{ rev: 1 }, { result: { kind: 'tie', text: 'Match tied' } }]) {
      await db.meta.put({ key, value: { ...wrong, ...old } });
      expect(await loadLeaders(l.cup), Object.keys(old)[0]).toEqual(all);
    }
    await db.meta.delete(key);
    expect(await loadLeaders(l.cup)).toEqual(all);
  });

  it('stores missing and old figures once, and leaves a broken match alone', async () => {
    const l = await newCup('league', ['Ants', 'Bees', 'Cats']), db = getDb(), [ants, bees, cats] = l.teams;
    await makeFixtures(l.cup, false);
    const [one, two, bad] = [await play(l, ants, bees), await play(l, bees, cats), await play(l, ants, cats)];
    const rows = await db.meta.bulkGet([one, two].map((id) => `figures:${id}`));
    await db.meta.delete(`figures:${one}`);
    await db.meta.put({ key: `figures:${two}`, value: { ...(rows[1]!.value as Figures), v: FIGURES_VERSION - 1 } });
    await db.meta.delete(`figures:${bad}`);
    await db.matches.update(bad, { result: { kind: 'tie', text: 'Match tied' } });
    await keepFigures({ tournamentId: l.cup });
    expect(await db.meta.bulkGet([one, two].map((id) => `figures:${id}`))).toEqual(rows);
    expect(await db.meta.get(`figures:${bad}`)).toBeUndefined();
    const put = vi.spyOn(db.meta, 'put');
    await keepFigures({ tournamentId: l.cup });
    expect(put).not.toHaveBeenCalled();
  });

  it('SR-35: names a finished match that cannot be counted, and gives no lists', async () => {
    const l = await newCup('knockout', ['Ants', 'Bees']), db = getDb();
    await makeDraw(l.cup, l.teams);
    const id = await play(l, l.teams[0], l.teams[1]), good = (await get('matches', id))!, player = (await get('players', l.players.get(l.teams[0])![0]))!;
    const refused = async (why: string) => {
      expect(await loadLeaders(l.cup), why).toMatchObject({ broken: { id } });
      expect(vi.mocked(console.error).mock.lastCall, why).toEqual([expect.stringContaining('leaders'), id, expect.objectContaining({ message: expect.stringContaining(why) })]);
      await db.matches.put(good);
      await db.players.put(player);
    };
    await db.matches.put({ ...good, result: null });
    await refused('has no result');
    await db.matches.put({ ...good, result: { kind: 'tie', text: 'Match tied' } });
    await refused('not the result of its balls');
    await db.matches.put({ ...good, teamA: crypto.randomUUID() });
    await refused('is not in the tournament');
    // A played match cannot lose its figures by a stored result that has none.
    await db.matches.put({ ...good, result: { kind: 'walk_over', winner: good.teamA, reason: 'Late' } });
    await refused("has balls, but its result is 'walk_over'");
    const key = `figures:${id}`, saved = (await db.meta.get(key))!, figures = saved.value as Figures;
    await db.meta.put({ key, value: { ...figures, players: { ...figures.players, bat: [{ ...figures.players.bat[0], team: 'x' }] } } });
    await refused('for a team that did not play');
    await db.meta.put(saved);
    await db.players.delete(player.id);
    await refused(`player ${player.id} not found`);
    expect(await loadLeaders(l.cup)).toMatchObject({ finished: 1 });
  });
});
