'use client';

import { useEffect, useRef, useState } from 'react';
import { addBall, cardText, pl, undo, type Extra, type Match, type WicketType } from '@/lib/scoring';
import type { StoredMatch } from '@/lib/db/legacy';
import { MatchSaver } from '@/lib/db/matchSaver';
import Board from './Board';
import Pad from './Pad';
import Side from './Side';
import Scorecard from './Scorecard';
import OversView from './OversView';

export type Tab = 'live' | 'card' | 'overs';
export interface WicketDraft { t: WicketType; who: 'st' | 'ns'; r: number }
export interface UI { m: Match; x: Extra | null; wk: WicketDraft | null; tab: Tab; err: string | null }
export type Update = (fn: (s: UI) => void) => void;

const TABS: [Tab, string][] = [['live', 'Live'], ['card', 'Scorecard'], ['overs', 'Overs']];

/**
 * Scores one match. `stored` is the match rebuilt from IndexedDB. Every
 * action runs the old engine on a copy, shows the result at once, and saves
 * it with MatchSaver (one save at a time, in order). Until a save is
 * finished the screen says so, and the browser asks before the page closes.
 */
export default function Scorer({ matchId, stored }: { matchId: string; stored: StoredMatch }) {
  const [s, setS] = useState<UI>(() => ({ m: stored.m, x: null, wk: null, tab: 'live', err: null }));
  const [copyMsg, setCopyMsg] = useState('');
  const cur = useRef(s);
  const [saving, setSaving] = useState(false);
  const saver = useRef<MatchSaver | null>(null);

  const commit = (next: UI) => { cur.current = next; setS(next); };

  saver.current ??= new MatchSaver(matchId, stored.version, {
    onSaving: setSaving,
    onFailed: (m, cause) => {
      console.error('CricScorer: could not save the match', cause);
      const why = `The last action was not saved. ${cause instanceof Error ? cause.message : String(cause)}`;
      commit({
        ...cur.current, m: m ?? cur.current.m, x: null, wk: null,
        err: m ? why : `${why} The stored score could not be read again. Reload the page before you continue.`,
      });
    },
  });

  // The database changed (another tab scored): show it.
  useEffect(() => {
    if (saver.current!.accept(stored)) commit({ ...cur.current, m: stored.m, x: null, wk: null });
  }, [stored, saving]);

  useEffect(() => {
    if (!saving) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [saving]);

  // Each change works on a copy, so React state is never mutated in place.
  const update: Update = fn => {
    const prev = cur.current;
    const next = structuredClone(prev);
    next.err = null;
    try { fn(next); }
    catch (e) {
      console.error('CricScorer: action failed', e);
      commit({ ...prev, err: e instanceof Error ? e.message : String(e) });
      return;
    }
    commit(next);
    if (JSON.stringify(next.m) === JSON.stringify(prev.m)) return;
    void saver.current!.save(next.m);
  };

  // Keyboard shortcuts on the Live tab: 0-6 runs, w wicket, u undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (s.tab !== 'live' || t.closest('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return;
      const inn = s.m.inn[s.m.inn.length - 1];
      if (s.m.result || inn.st == null || inn.ns == null || inn.bw == null || s.wk) return;
      if (/^[0-6]$/.test(e.key)) update(n => { addBall(n.m, +e.key, n.x, null); n.x = null; });
      else if (e.key === 'w') update(n => { n.wk = { t: n.x === 'wd' ? 'Stumped' : n.x ? 'Run out' : 'Bowled', who: 'st', r: 0 }; });
      else if (e.key === 'u') update(n => { undo(n.m); n.x = null; });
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
            {T.A.name} v {T.B.name} · {pl(s.m.cfg.overs, 'over')} a side{s.m.sample ? ' · sample match' : ''}
            {saving && <span className="saving" role="status"> · Saving…</span>}
          </p>
          <Board m={s.m} />
          <nav className="tabs" role="tablist" aria-label="Views">
            {TABS.map(([id, label]) => (
              <button key={id} role="tab" id={`t-${id}`} aria-selected={s.tab === id}
                onClick={() => { setCopyMsg(''); update(n => { n.tab = id; }); }}>{label}</button>
            ))}
          </nav>
        </div>
      </section>
      <main className="band">
        <div className="wrap">
          {s.err && <p className="errbar" role="alert">{s.err}</p>}
          {s.tab === 'live' && (
            <div className="grid">
              <div className="card"><Pad s={s} update={update} onCopy={copy} copyMsg={copyMsg} /></div>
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
