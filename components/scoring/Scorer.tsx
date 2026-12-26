'use client';

import { useEffect, useRef, useState } from 'react';
import { openers, playBall, undoEvents } from '@/lib/domain/actions';
import { cardText, pl, replay, type Extra, type State } from '@/lib/domain/engine';
import type { Dismissal, EventDraft, MatchEvent } from '@/lib/domain/types';
import { markUndone, toRows, type Change, type StoredMatch } from '@/lib/db/matchStore';
import { MatchSaver } from '@/lib/db/matchSaver';
import Board from './Board';
import Pad from './Pad';
import Side from './Side';
import Scorecard from './Scorecard';
import OversView from './OversView';

export type Tab = 'live' | 'card' | 'overs';
export interface WicketDraft { t: Dismissal; who: 'st' | 'ns'; r: number }
/** `x`, `wk` and `pick` (choosing another bowler) prepare the next action. They are not stored. */
interface Draft { x: Extra | null; wk: WicketDraft | null; pick: boolean }
export interface UI extends Draft { m: State; events: MatchEvent[]; tab: Tab; err: string | null }
/** What the scoring pad can do. */
export interface Actions {
  show: (patch: Partial<Draft>) => void;
  act: (action: (m: State) => EventDraft[]) => void;
  tapRuns: (r: number) => void;
  openWicket: () => void;
  undo: () => void;
}
const NO_DRAFT: Draft = { x: null, wk: null, pick: false };

const TABS: [Tab, string][] = [['live', 'Live'], ['card', 'Scorecard'], ['overs', 'Overs']];

/**
 * Scores one match. `stored` is the match rebuilt from IndexedDB. Every
 * action makes new events, shows the new score at once, and saves only those
 * events with MatchSaver (one save at a time, in order). Until a save is
 * finished the screen says so, and the browser asks before the page closes.
 */
export default function Scorer({ matchId, stored }: { matchId: string; stored: StoredMatch }) {
  const [s, setS] = useState<UI>(() => ({ ...NO_DRAFT, m: stored.m, events: stored.events, tab: 'live', err: null }));
  const [copyMsg, setCopyMsg] = useState('');
  const cur = useRef(s);
  const [saving, setSaving] = useState(false);
  const saver = useRef<MatchSaver | null>(null);

  const commit = (next: UI) => { cur.current = next; setS(next); };

  saver.current ??= new MatchSaver(matchId, stored.version, {
    onSaving: setSaving,
    onFailed: (now, cause) => {
      console.error('CricScorer: could not save the match', cause);
      const why = `The last action was not saved. ${cause instanceof Error ? cause.message : String(cause)}`;
      commit({
        ...cur.current, ...(now && { m: now.m, events: now.events }), ...NO_DRAFT,
        err: now ? why : `${why} The stored score could not be read again. Reload the page before you continue.`,
      });
    },
  });

  // The database changed (another tab scored): show it.
  useEffect(() => {
    if (saver.current!.accept(stored)) commit({ ...cur.current, m: stored.m, events: stored.events, ...NO_DRAFT });
  }, [stored, saving]);

  useEffect(() => {
    if (!saving) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [saving]);

  const show = (patch: Partial<UI>) => commit({ ...cur.current, err: null, ...patch });

  /** Shows the events after an action and saves the change. When a rule refuses it, only the message changes. */
  const run = (step: (now: UI) => { events: MatchEvent[]; m: State; change: Change } | null) => {
    try {
      const next = step(cur.current);
      if (!next) return;
      // An extra that was chosen stays chosen after a swap or a new bowler, until a ball or Undo.
      const keep = 'add' in next.change && next.change.add.every(e => e.kind !== 'ball');
      show({ ...(keep ? { pick: false } : NO_DRAFT), events: next.events, m: next.m });
      void saver.current!.save(next.change);
    } catch (e) {
      console.error('CricScorer: action failed', e);
      show({ err: e instanceof Error ? e.message : String(e) });
    }
  };

  const act: Actions['act'] = action => run(now => {
    let { events, m } = now;
    const add: MatchEvent[] = [];
    // The ball that ends the 1st innings also brings in the openers, so Undo removes them with it.
    for (const make of [action, openers]) {
      const rows = toRows(matchId, events, make(m));
      if (!rows.length) continue;
      add.push(...rows);
      events = [...events, ...rows];
      m = replay(m.cfg, events);
    }
    return { events, m, change: { add } };
  });

  const pad: Actions = {
    show, act,
    tapRuns: r => {
      const { x } = cur.current;
      act(m => playBall(m, { runs: r, extra: x ?? 'none', boundary: (!x || x === 'nb') && (r === 4 || r === 6) }));
    },
    openWicket: () => {
      const { x } = cur.current;
      show({ wk: { t: x === 'wd' ? 'stumped' : x ? 'run_out' : 'bowled', who: 'st', r: 0 } });
    },
    undo: () => run(now => {
      const [first] = undoEvents(now.events);
      if (!first) { show(NO_DRAFT); return null; }
      const events = markUndone(now.events);
      return { events, m: replay(now.m.cfg, events), change: { undo: first.id } };
    }),
  };

  // Keyboard shortcuts on the Live tab: 0-6 runs, w wicket, u undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (s.tab !== 'live' || t.closest('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return;
      const inn = s.m.inn[s.m.inn.length - 1];
      if (s.m.result || inn.st == null || inn.ns == null || inn.bw == null || s.wk || s.pick) return;
      if (/^[0-6]$/.test(e.key)) pad.tapRuns(+e.key);
      else if (e.key === 'w') pad.openWicket();
      else if (e.key === 'u') pad.undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const copy = async () => {
    try { await navigator.clipboard.writeText(cardText(s.m)); setCopyMsg('Scorecard copied.'); }
    catch { setCopyMsg('Copy was blocked by the browser.'); }
  };

  const T = s.m.cfg.teams;

  return (
    <>
      <section className="matchhd band" aria-label="Match">
        <div className="wrap">
          <p className="meta">
            {T.A.name} v {T.B.name} · {pl(s.m.cfg.overs, 'over')} a side
            {saving && <span className="saving" role="status"> · Saving…</span>}
          </p>
          <Board m={s.m} />
          <nav className="tabs" role="tablist" aria-label="Views">
            {TABS.map(([id, label]) => (
              <button key={id} role="tab" id={`t-${id}`} aria-selected={s.tab === id}
                onClick={() => { setCopyMsg(''); show({ tab: id }); }}>{label}</button>
            ))}
          </nav>
        </div>
      </section>
      <main className="band">
        <div className="wrap">
          {s.err && <p className="errbar" role="alert">{s.err}</p>}
          {s.tab === 'live' && (
            <div className="grid">
              <div className="card"><Pad s={s} pad={pad} onCopy={copy} copyMsg={copyMsg} /></div>
              <Side m={s.m} />
            </div>
          )}
          {s.tab === 'card' && <Scorecard m={s.m} onCopy={copy} copyMsg={copyMsg} />}
          {s.tab === 'overs' && <OversView m={s.m} />}
        </div>
      </main>
    </>
  );
}
