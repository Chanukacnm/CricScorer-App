'use client';

import { useEffect, useRef, useState } from 'react';
import {
  addBall, cardText, newMatch, pl, sampleMatch, undo,
  type Extra, type Match, type WicketType,
} from '@/lib/scoring';
import Board from './Board';
import Pad from './Pad';
import Side from './Side';
import Scorecard from './Scorecard';
import OversView from './OversView';
import Setup, { defaultDraft, type Draft } from './Setup';
import OfflineStatus from './OfflineStatus';

export type Tab = 'live' | 'card' | 'overs' | 'setup';
export interface WicketDraft { t: WicketType; who: 'st' | 'ns'; r: number }
export interface UI { m: Match; x: Extra | null; wk: WicketDraft | null; tab: Tab; draft: Draft; err: string | null }
export type Update = (fn: (s: UI) => void) => void;

const KEY = 'cricscorer.v1';
const TABS: [Tab, string][] = [['live', 'Live'], ['card', 'Scorecard'], ['overs', 'Overs'], ['setup', 'New match']];

function isUI(v: unknown): v is UI {
  const o = v as UI;
  return !!o && typeof o === 'object' && !!o.m?.cfg && Array.isArray(o.m.inn) && !!o.draft;
}

export default function Scorer() {
  const [s, setS] = useState<UI>(() => ({ m: sampleMatch(), x: null, wk: null, tab: 'live', draft: defaultDraft(), err: null }));
  const [copyMsg, setCopyMsg] = useState('');
  const loaded = useRef(false);

  // Each change works on a copy, so React state is never mutated in place.
  const update: Update = fn => setS(prev => {
    const next = structuredClone(prev);
    next.err = null;
    try { fn(next); }
    catch (e) {
      console.error('CricScorer: action failed', e);
      const keep = structuredClone(prev);
      keep.err = e instanceof Error ? e.message : String(e);
      return keep;
    }
    return next;
  });

  // Load the saved match once, after the first render (keeps server and client HTML the same).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved: unknown = JSON.parse(raw);
        if (isUI(saved)) setS({ ...saved, err: null });
        else console.error('CricScorer: saved data has an unknown shape and was ignored');
      }
    } catch (e) { console.error('CricScorer: could not read saved match', e); }
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try { localStorage.setItem(KEY, JSON.stringify(s)); }
    catch (e) { console.error('CricScorer: could not save match', e); }
  }, [s]);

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
      <header className="band">
        <div className="wrap">
          <div className="brand">
            <img src="/icon-96.png" width={42} height={42} alt="" className="logo" />
            <h1>CricScorer</h1>
            <span className="tag">Best for offline scoring</span>
            <OfflineStatus />
            <span className="meta">
              {T.A.name} v {T.B.name} · {pl(s.m.cfg.overs, 'over')} a side{s.m.sample ? ' · sample match' : ''}
            </span>
          </div>
          <Board m={s.m} />
          <nav className="tabs" role="tablist" aria-label="Views">
            {TABS.map(([id, label]) => (
              <button key={id} role="tab" id={`t-${id}`} aria-selected={s.tab === id}
                onClick={() => { setCopyMsg(''); update(n => { n.tab = id; }); }}>{label}</button>
            ))}
          </nav>
        </div>
      </header>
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
          {s.tab === 'setup' && (
            <Setup draft={s.draft}
              onDraft={(id, v) => update(n => { n.draft[id] = v; })}
              onStart={cfg => update(n => { n.m = newMatch(cfg); n.x = null; n.wk = null; n.tab = 'live'; })}
              onSample={() => update(n => { n.m = sampleMatch(); n.x = null; n.wk = null; n.tab = 'live'; })} />
          )}
        </div>
      </main>
    </>
  );
}
