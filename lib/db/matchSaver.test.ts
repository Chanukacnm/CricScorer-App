import { beforeEach, describe, expect, it } from 'vitest';
import { addBall, sampleMatch, type Match } from '../domain/scoring';
import { loadLegacyMatch, saveLegacyMatch, StaleMatchError, syncLegacyMatch } from './legacy';
import { MatchSaver } from './matchSaver';
import { deleteDb } from './schema';

beforeEach(() => deleteDb());

/** One open tab: a screen and its saver. `tap` works like the run buttons. */
async function openTab(id: string, io?: { load: typeof loadLegacyMatch; sync: typeof syncLegacyMatch }) {
  const stored = (await loadLegacyMatch(id))!;
  const tab = { screen: stored.m, errors: [] as unknown[], saving: [] as boolean[], saver: null as unknown as MatchSaver, tap: (_r: number): Promise<void> => Promise.resolve() };
  tab.saver = new MatchSaver(id, stored.version, {
    io,
    onSaving: (s) => tab.saving.push(s),
    onFailed: (m, cause) => { if (m) tab.screen = m; tab.errors.push(cause); },
  });
  tab.tap = (r) => {
    const next = structuredClone(tab.screen);
    addBall(next, r, null, null);
    tab.screen = next;
    return tab.saver.save(next);
  };
  return tab;
}
const runs = (m: Match) => m.inn[1].ev.map((e) => e.r);
const inDb = async (id: string) => runs((await loadLegacyMatch(id))!.m);

describe('MatchSaver', () => {
  it('saves fast taps in order and reports saving once', async () => {
    const id = await saveLegacyMatch(sampleMatch());
    const start = await inDb(id);
    const tab = await openTab(id);
    tab.tap(4);
    await tab.tap(2);
    expect(await inDb(id)).toEqual([...start, 4, 2]);
    expect([tab.saving, tab.errors]).toEqual([[true, false], []]);
  });

  it('keeps the other tab\'s ball when more taps come before and during the reload', async () => {
    const id = await saveLegacyMatch(sampleMatch());
    const start = await inDb(id);
    let duringRead: Promise<void> | undefined;
    const a = await openTab(id);
    const b = await openTab(id, {
      sync: syncLegacyMatch,
      load: async (m) => { duringRead ??= b.tap(2); return loadLegacyMatch(m); },
    });
    await a.tap(4);
    b.tap(1);
    await b.tap(3);
    await duringRead;
    expect(await inDb(id)).toEqual([...start, 4]);
    expect(runs(b.screen)).toEqual([...start, 4]);
    expect(b.errors).toHaveLength(1);
    expect(b.errors[0]).toBeInstanceOf(StaleMatchError);
    // It can go on from the newest score.
    await b.tap(1);
    expect(await inDb(id)).toEqual([...start, 4, 1]);
  });

  it('takes a newer stored match, but not its own save or an older read', async () => {
    const id = await saveLegacyMatch(sampleMatch());
    const old = (await loadLegacyMatch(id))!;
    const a = await openTab(id), b = await openTab(id);
    await a.tap(4);
    const now = (await loadLegacyMatch(id))!;
    expect([a.saver.accept(old), a.saver.accept(now), b.saver.accept(now), b.saver.accept(now)]).toEqual([false, false, true, false]);
  });
});
