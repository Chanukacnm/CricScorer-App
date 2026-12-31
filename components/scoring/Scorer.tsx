'use client';

import { useEffect, useRef, useState } from 'react';
import { playBall, undoEvents, type BallInput } from '@/lib/domain/actions';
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
/** `f` is the fielder: undefined is not chosen yet, null is "Not recorded". */
export interface WicketDraft { t: Dismissal; who: 'st' | 'ns'; r: number; f?: string | null }
/** What prepares the next action. `pick`: choosing another bowler. `menu`: the More panel is open. `allRun`: a 4 or 6 is no boundary. `note` goes with the next ball. */
interface Draft { x: Extra | null; wk: WicketDraft | null; pick: boolean; menu: boolean; allRun: boolean; note: string }
export interface UI extends Draft { m: State; events: MatchEvent[]; tab: Tab; err: string | null }
/** What the scoring pad can do. */
export interface Actions {
  show: (patch: Partial<Draft>) => void;
  act: (action: (m: State) => EventDraft[]) => void;
  /** Scores a ball with the note. */
  ball: (b: BallInput) => void;
  tapRuns: (r: number) => void;
  openWicket: () => void;
  undo: () => void;
}
const NO_DRAFT: Draft = { x: null, wk: null, pick: false, menu: false, allRun: false, note: '' };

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

  // The message is at the top, and the button can be far below it.
  const errBar = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (s.err) errBar.current?.scrollIntoView({ block: 'center' }); }, [s.err]);

  /** Shows the events after an action and saves the change. When a rule refuses it, only the message changes. */
  const run = (step: (now: UI) => { events: MatchEvent[]; m: State; change: Change } | null) => {
    try {
      const next = step(cur.current);
      if (!next) return;
      // What was chosen for the next ball stays chosen until a ball, Undo, or the end of the innings.
      const keep = 'add' in next.change && next.change.add.every(e => e.kind !== 'ball')
        && !next.m.result && next.m.inn.length === cur.current.m.inn.length;
      show({ ...(keep ? { pick: false, menu: false } : NO_DRAFT), events: next.events, m: next.m });
      void saver.current!.save(next.change);
    } catch (e) {
      console.error('CricScorer: action failed', e);
      show({ err: e instanceof Error ? e.message : String(e) });
    }
  };

  const act: Actions['act'] = action => run(now => {
    const add = toRows(matchId, now.events, action(now.m)), events = [...now.events, ...add];
    return { events, m: replay(now.m.cfg, events), change: { add } };
  });

  const pad: Actions = {
    show, act,
    ball: b => {
      const commentary = cur.current.note.trim();
      act(m => playBall(m, { ...b, ...(commentary && { commentary }) }));
    },
    tapRuns: r => {
      const { x, allRun } = cur.current;
      pad.ball({ runs: r, extra: x ?? 'none', boundary: !allRun && (!x || x === 'nb') && (r === 4 || r === 6) });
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
      if (s.m.result || inn.st == null || inn.ns == null || inn.bw == null || s.wk || s.pick || s.menu) return;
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
          {s.err && <p className="errbar" role="alert" ref={errBar}>{s.err}</p>}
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
