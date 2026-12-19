'use client';

import { useEffect, useRef, useState } from 'react';
import { addBall, cardText, pl, undo, type Extra, type Match, type WicketType } from '@/lib/scoring';
import { syncLegacyMatch } from '@/lib/db/legacy';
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
 * it with syncLegacyMatch (one save at a time, in order).
 */
export default function Scorer({ matchId, stored }: { matchId: string; stored: Match }) {
  const [s, setS] = useState<UI>(() => ({ m: stored, x: null, wk: null, tab: 'live', err: null }));
  const [copyMsg, setCopyMsg] = useState('');
  const cur = useRef(s);
  const latest = useRef(stored);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0); // saves not finished yet; the screen is ahead of the database

  const commit = (next: UI) => { cur.current = next; setS(next); };

  // The database changed (a save finished, or another tab scored): show it.
  useEffect(() => {
    latest.current = stored;
    if (pending.current > 0) return;
    commit({ ...cur.current, m: stored });
  }, [stored]);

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
    pending.current++;
    queue.current = queue.current
      .then(() => syncLegacyMatch(matchId, next.m))
      .catch(e => {
        console.error('CricScorer: could not save the match', e);
        commit({ ...cur.current, m: latest.current, x: null, wk: null, err: `The last action could not be saved: ${e instanceof Error ? e.message : String(e)}` });
      })
      .then(() => { pending.current--; });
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
