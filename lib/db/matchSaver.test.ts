import { beforeEach, describe, expect, it } from 'vitest';
import { playBall } from '../domain/actions';
import { replay } from '../domain/engine';
import { sampleMatch } from '../domain/scoring';
import { saveLegacyMatch, StaleMatchError } from './legacy';
import { MatchSaver } from './matchSaver';
import { loadMatch, saveAction, toRows, type StoredMatch } from './matchStore';
import { deleteDb } from './schema';

beforeEach(() => deleteDb());

/** One open tab: a screen and its saver. `tap` works like the run buttons. */
async function openTab(id: string, io?: { load: typeof loadMatch; save: typeof saveAction }) {
  const stored = (await loadMatch(id))!;
  const tab = { screen: stored, errors: [] as unknown[], saving: [] as boolean[], saver: null as unknown as MatchSaver, tap: (_r: number): Promise<void> => Promise.resolve() };
  tab.saver = new MatchSaver(id, stored.version, {
    io,
    onSaving: (s) => tab.saving.push(s),
    onFailed: (m, cause) => { if (m) tab.screen = m; tab.errors.push(cause); },
  });
  tab.tap = (r) => {
    const add = toRows(id, tab.screen.events, playBall(tab.screen.m, { runs: r, extra: 'none', boundary: r === 4 }));
    const events = [...tab.screen.events, ...add];
    tab.screen = { ...tab.screen, events, m: replay(tab.screen.m.cfg, events) };
    return tab.saver.save({ add });
  };
  return tab;
}
const runs = ({ m }: StoredMatch) => m.inn[1].ev.map((e) => e.r);
const inDb = async (id: string) => runs((await loadMatch(id))!);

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
      save: saveAction,
      load: async (m) => { duringRead ??= b.tap(2); return loadMatch(m); },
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
    const old = (await loadMatch(id))!;
    const a = await openTab(id), b = await openTab(id);
    await a.tap(4);
    const now = (await loadMatch(id))!;
    expect([a.saver.accept(old), a.saver.accept(now), b.saver.accept(now), b.saver.accept(now)]).toEqual([false, false, true, false]);
  });

  it('saves nothing on a wrong screen when the match could not be read after a failed save', async () => {
    const id = await saveLegacyMatch(sampleMatch());
    const start = await inDb(id);
    let broken = true;
    const tab = await openTab(id, {
      save: async (...a) => { if (broken) throw new Error('disk full'); return saveAction(...a); },
      load: async (m) => { if (broken) throw new Error('cannot read'); return loadMatch(m); },
    });
    await tab.tap(4);
    broken = false;
    await tab.tap(2); // made on a screen that still shows the 4
    expect(tab.errors.map(String)).toEqual(['Error: disk full', expect.stringContaining('StaleMatchError')]);
    expect([await inDb(id), runs(tab.screen)]).toEqual([start, start]);
    await tab.tap(1);
    expect(await inDb(id)).toEqual([...start, 1]);
  });
});
