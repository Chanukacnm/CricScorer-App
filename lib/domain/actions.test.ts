// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { legacyEvents } from '../db/legacy';
import { Game, rows, setup, uuid } from './__tests__/kit';
import { bowlerBlocked, bringIn, FIELDED, playBall, quota, refuseWicket, setBowler, swapStrike, undoEvents, wicketsOn } from './actions';
import { calc, cardText, chipLabel, desc, replay, type Setup, type State } from './engine';
import * as old from './scoring';
import { DISMISSALS, EXTRAS } from './schemas';
import type { BallPayload, Dismissal, Wicket } from './types';

const NAME: Record<Dismissal, old.WicketType> = {
  bowled: 'Bowled', caught: 'Caught', caught_and_bowled: 'Caught', lbw: 'LBW', run_out: 'Run out', stumped: 'Stumped', hit_wicket: 'Hit wicket',
};
const TYPE = Object.fromEntries(Object.entries(NAME).filter(([k]) => k !== 'caught_and_bowled').map(([k, v]) => [v, k])) as Record<old.WicketType, Dismissal>;

// The same picture of a match from both engines. A crease with nobody chosen in a new innings differs
// by design (the old engine put in the first two players), so it is compared only once a ball is bowled.
const newView = (s: State) => ({
  result: s.result && 'text' in s.result ? s.result.text : null,
  card: s.inn.every((i) => i.ev.length) ? cardText(s) : null,
  inn: s.inn.map((i, k) => {
    const c = calc(s, k), ball = (e: State['inn'][0]['ev'][0]) => [e.r, e.x, e.w && NAME[e.w.t], e.w && e.w.who, e.st, e.ns, e.bw];
    if (i.tot !== c.tot || i.wk !== c.wk || i.legal !== c.legal) throw new Error(`replay() and calc() differ in innings ${k + 1}`);
    return {
      bat: i.bat, closed: i.closed, crease: i.ev.length ? [i.st, i.ns, i.bw] : null,
      sum: [c.tot, c.wk, c.legal, c.pr, c.prb], ext: c.ext, order: i.ev.length ? c.order : null, fow: c.fow,
      B: c.B.map((x) => [x.n, x.r, x.b, x.f, x.s, x.out && NAME[x.out.t as Dismissal], x.out && x.out.bw, i.ev.length ? x.in : null]),
      W: c.W.map(({ id: _id, ...w }) => w),
      overs: [...c.overs, c.cur].map((o) => [o.r, o.br, o.w, o.bw, o.b.map(ball)]),
      log: c.log.map((l) => [l.ball, l.bwn, l.btn, l.outn, chipLabel(l.e), l.e.w ? null : desc(l.e)]),
    };
  }),
});
const oldView = (m: old.Match) => ({
  result: m.result,
  card: m.inn.every((i) => i.ev.length) ? old.cardText(m) : null,
  inn: m.inn.map((i, k) => {
    const c = old.calc(m, k), ball = (e: old.Ball) => [e.r, e.x, e.w && e.w.t, e.w && e.w.who, e.st, e.ns, e.bw];
    return {
      bat: i.bat, closed: i.closed, crease: i.ev.length ? [i.st, i.ns, i.bw] : null,
      sum: [c.tot, c.wk, c.legal, c.pr, c.prb], ext: c.ext, order: i.ev.length ? c.order : null, fow: c.fow,
      B: c.B.map((x) => [x.n, x.r, x.b, x.f, x.s, x.out && x.out.t, x.out && x.out.bw, i.ev.length ? x.in : null]),
      W: c.W,
      overs: [...c.overs, c.cur].map((o) => [o.r, o.br, o.w, o.bw, o.b.map(ball)]),
      log: c.log.map((l) => [l.ball, l.bwn, l.btn, l.outn, old.chipLabel(l.e), l.e.w ? null : old.desc(l.e)]),
    };
  }),
});

/** A fast text check first; the slow, readable comparison runs only when something differs. */
function same(s: State, m: old.Match, at: string) {
  const x = newView(s), y = oldView(m);
  if (JSON.stringify(x) !== JSON.stringify(y)) expect(x, at).toEqual(y);
}

const idsOf = (cfg: Setup) => ({ A: cfg.teams.A.xi.map((p) => p.id), B: cfg.teams.B.xi.map((p) => p.id) });
/** An old match, stored as M1 stores it, and read by the new engine. The toss is not stored, as in M1. */
const viaStorage = (m: old.Match, cfg: Setup) => replay({ ...cfg, first: null }, rows(legacyEvents(m, idsOf(cfg))));

function random(seed: number) {
  let x = seed * 7919 + 1;
  return (n: number) => { x = (x * 16807) % 2147483647; return x % n; };
}

interface Seen { extras: Set<string>; outs: Set<string>; results: Set<string>; undone: number; undoneOverBreak: number; swaps: number }

/** Plays one random match on both engines, tap by tap, and compares them after every tap. */
function playBoth(seed: number, seen: Seen) {
  const rnd = random(seed), size = 2 + rnd(10), overs = 1 + rnd(8);
  const cfg = setup({ overs: size < 5 ? 1 : overs, first: rnd(2) ? 'A' : 'B' }, size);
  const m = old.newMatch({ teams: { A: { name: 'Alpha', pl: cfg.teams.A.xi.map((p) => p.name) }, B: { name: 'Beta', pl: cfg.teams.B.xi.map((p) => p.name) } }, overs: cfg.overs, first: cfg.first! });
  const g = new Game(cfg);
  const oldInn = () => m.inn[m.inn.length - 1];
  const id = (side: 'bat' | 'bowl', i: number) => cfg.teams[oldInn()[side]].xi[i].id;
  const check = (step: number) => {
    same(g.state, m, `seed ${seed}, step ${step}`);
    same(viaStorage(m, cfg), m, `seed ${seed}, step ${step}, stored`);
  };
  for (let step = 0; step < 400 && !m.result; step++) {
    const inn = oldInn(), k = m.inn.length - 1;
    if (g.inn.st === null || g.inn.ns === null) {
      // The old engine puts in players 1 and 2 by itself at the start of an innings.
      let pick = !inn.ev.length ? (g.inn.st === null ? inn.st! : inn.ns!) : -1;
      if (pick < 0) {
        const free = old.calc(m, k).B.flatMap((x, i) => (x.in ? [] : [i]));
        pick = free[rnd(free.length)];
        if (inn.st === null) inn.st = pick; else inn.ns = pick;
      }
      g.add(bringIn(g.state, id('bat', pick)));
      if (inn.ev.length) check(step);
      continue;
    }
    if (inn.bw === null) {
      const c = old.calc(m, k), can = c.W.flatMap((w, i) => (c.overs.at(-1)?.bw === i || Math.floor(w.bl / 6) >= old.quota(m) ? [] : [i]));
      expect(c.W.flatMap((_, i) => (bowlerBlocked(g.state, id('bowl', i)) ? [] : [i]))).toEqual(can);
      if (!can.length) return { m, g, cfg }; // nobody may bowl: same dead end in both engines
      inn.bw = can[rnd(can.length)];
      g.add(setBowler(g.state, id('bowl', inn.bw)));
      check(step);
      continue;
    }
    const act = rnd(20);
    if (act === 0) {
      [inn.st, inn.ns] = [inn.ns, inn.st];
      g.add(swapStrike(g.state));
      seen.swaps++;
    } else if (act === 1 && m.inn.some((i) => i.ev.length)) {
      const before = m.inn.length;
      old.undo(m);
      g.remove(undoEvents(g.events));
      seen.undone++;
      if (m.inn.length < before) seen.undoneOverBreak++;
    } else {
      const x = ([null, null, null, null, 'wd', 'nb', 'b', 'lb'] as const)[rnd(8)];
      const wicket = rnd(7) === 0, types = g.inn.free ? ['Run out'] as const : x === 'wd' ? ['Stumped', 'Run out', 'Hit wicket'] as const : x ? ['Run out'] as const : old.TYPES;
      const t = types[rnd(types.length)], who = t === 'Run out' && rnd(2) ? inn.ns! : inn.st!;
      const r = wicket ? (t === 'Run out' ? rnd(4) : 0) : rnd(8);
      seen.extras.add(String(x));
      if (wicket) seen.outs.add(t);
      const playerOut = id('bat', who);
      g.add(playBall(g.state, {
        runs: r, extra: x ?? 'none', boundary: (x === null || x === 'nb') && (r === 4 || r === 6),
        ...(wicket ? { wicket: { type: TYPE[t], playerOut } } : {}),
      }));
      old.addBall(m, r, x, wicket ? { t, who } : null);
    }
    check(step);
  }
  if (m.result) seen.results.add(m.result.replace(/^\w+ won|\d+/g, '').trim().replace(/s$/, ''));
  return { m, g, cfg };
}

describe('old and new engine agree (AC-63)', () => {
  it('on 200 random matches, after every tap, live and from the events M1 would store', () => {
    const seen: Seen = { extras: new Set(), outs: new Set(), results: new Set(), undone: 0, undoneOverBreak: 0, swaps: 0 };
    for (let seed = 1; seed <= 200; seed++) {
      playBoth(seed, seen);
    }
    // The random matches really reach every case.
    expect([...seen.extras].sort()).toEqual(['b', 'lb', 'nb', 'null', 'wd']);
    expect([...seen.outs].sort()).toEqual([...old.TYPES].sort());
    expect([...seen.results].sort()).toEqual(['Match tied', 'by  run', 'by  wicket']);
    expect(Math.min(seen.undone, seen.undoneOverBreak, seen.swaps)).toBeGreaterThan(0);
  }, 60_000);

  it('on the sample match, half-way and finished', () => {
    const m = old.sampleMatch();
    const base = setup({ overs: m.cfg.overs, first: null }, 11);
    const named = (key: 'A' | 'B') => ({ ...base.teams[key], name: m.cfg.teams[key].name, xi: base.teams[key].xi.map((p, i) => ({ ...p, name: m.cfg.teams[key].pl[i] })) });
    const cfg = { ...base, teams: { A: named('A'), B: named('B') } };
    expect(newView(viaStorage(m, cfg))).toEqual(oldView(m));
    for (let i = 0; i < 400 && !m.result; i++) {
      const inn = m.inn[1], c = old.calc(m, 1);
      if (inn.st === null) inn.st = c.B.findIndex((x) => !x.in);
      else if (inn.ns === null) inn.ns = c.B.findIndex((x) => !x.in);
      else if (inn.bw === null) inn.bw = c.overs.at(-1)?.bw === 0 ? 1 : 0;
      else old.addBall(m, 0, null, null);
    }
    expect(m.result).not.toBeNull();
    expect(newView(viaStorage(m, cfg))).toEqual(oldView(m));
  });
});

describe('undo (AC-65)', () => {
  const ready = (overs = 1) => {
    const g = new Game(setup({ overs }));
    const A = g.cfg.teams.A.xi, B = g.cfg.teams.B.xi;
    return { g: g.add(bringIn(g.state, A[0].id)).add(bringIn(g.state, A[1].id)).add(setBowler(g.state, B[0].id)), A, B };
  };
  const dot = { runs: 0, extra: 'none', boundary: false } as const;

  it('removes the ball with the batter and the swap chosen after it', () => {
    const { g, A } = ready();
    const before = g.state;
    g.add(playBall(g.state, { ...dot, wicket: { type: 'lbw', playerOut: A[0].id } })).add(bringIn(g.state, A[2].id)).add(swapStrike(g.state));
    const gone = undoEvents(g.events);
    expect(gone.map((e) => e.kind)).toEqual(['ball', 'batter_in', 'swap']);
    expect(g.remove(gone).state).toEqual(before);
  });

  it('goes back over the innings break and brings back a finished match', () => {
    const { g, A, B } = ready();
    for (let i = 0; i < 5; i++) g.add(playBall(g.state, dot));
    const before = g.state;
    g.add(playBall(g.state, dot));
    g.add(bringIn(g.state, B[0].id)).add(bringIn(g.state, B[1].id)).add(setBowler(g.state, A[0].id));
    const second = g.state;
    g.add(playBall(g.state, { ...dot, runs: 1 }));
    expect(g.state.result?.kind).toBe('win');
    expect(g.remove(undoEvents(g.events)).state).toEqual(second);
    expect(g.remove(undoEvents(g.events)).state).toEqual(before);
  });

  it('takes back the last choice before the first ball, one at a time', () => {
    const { g } = ready();
    for (const kind of ['bowler_change', 'batter_in', 'batter_in']) {
      const gone = undoEvents(g.events);
      expect(gone.map((e) => e.kind)).toEqual([kind]);
      g.remove(gone);
    }
    expect([g.inn.st, g.inn.ns, g.inn.bw, undoEvents(g.events)]).toEqual([null, null, null, []]);
  });
});

it('opens a version 1 match with a new batter and a swap before the next ball', () => {
  const cfg = setup();
  const m = old.newMatch({ teams: { A: { name: 'Alpha', pl: cfg.teams.A.xi.map((p) => p.name) }, B: { name: 'Beta', pl: cfg.teams.B.xi.map((p) => p.name) } }, overs: 2, first: 'A' });
  m.inn[0].bw = 0;
  for (const [who, next] of [[0, 2], [1, 3]] as const) {
    old.addBall(m, 0, null, { t: 'Run out', who });
    const inn = m.inn[0];
    if (inn.st === null) inn.st = next; else inn.ns = next;
    [inn.st, inn.ns] = [inn.ns, inn.st];
    same(viaStorage(m, cfg), m, `out ${who}`);
  }
});

describe('actions refuse what is not allowed', () => {
  it('with a clear message', () => {
    const g = new Game(setup({ overs: 6 }));
    const A = g.cfg.teams.A.xi, B = g.cfg.teams.B.xi, dot = { runs: 0, extra: 'none', boundary: false } as const;
    expect(() => swapStrike(g.state)).toThrow('Choose both batters first.');
    expect(() => bringIn(g.state, B[0].id)).toThrow('not in the batting side');
    g.add(bringIn(g.state, A[0].id));
    expect(() => bringIn(g.state, A[0].id)).toThrow('a1 has already batted.');
    g.add(bringIn(g.state, A[1].id));
    expect(() => bringIn(g.state, A[2].id)).toThrow('Both batters are already in.');
    expect(() => setBowler(g.state, A[3].id)).toThrow('not in the bowling side');
    g.add(setBowler(g.state, B[0].id));
    expect(() => playBall(g.state, { ...dot, runs: 8 })).toThrow('from 0 to 7');
    expect(() => playBall(g.state, { ...dot, runs: 1.5 })).toThrow('from 0 to 7');
    expect(() => playBall(g.state, { ...dot, wicket: { type: 'run_out', playerOut: A[3].id } })).toThrow('one of the two batters');
    expect(() => playBall(g.state, { ...dot, wicket: { type: 'caught', playerOut: A[0].id, fielder: A[3].id } })).toThrow('fielder must be in the bowling side');
    g.add(setBowler(g.state, B[1].id)); // allowed: no ball bowled yet
    g.add(playBall(g.state, dot));
    expect(() => setBowler(g.state, B[0].id)).toThrow('before the first ball');
    for (let i = 0; i < 5; i++) g.add(playBall(g.state, dot));
    expect(() => setBowler(g.state, B[1].id)).toThrow('bowled last');
    expect(quota(g.state)).toBe(2);
  });
});

describe('wicket rules (AC-91, AC-136)', () => {
  const [st, ns, bw, f] = [uuid(100), uuid(101), uuid(200), uuid(201)];
  const refused = (over: Partial<BallPayload>, wicket: Partial<Wicket>, free = false) => {
    const ball: BallPayload = { runs: 0, extra: 'none', boundary: false, striker: st, nonStriker: ns, bowler: bw, wicket: { type: 'caught', playerOut: st, ...wicket }, ...over };
    try { refuseWicket(ball, free); return null; } catch (e) { return (e as Error).message; }
  };

  it('allows only the ways to get out that the delivery has', () => {
    const allowed = Object.fromEntries(EXTRAS.map((extra) => [extra, DISMISSALS.filter((type) => refused({ extra }, { type }) === null).sort()]));
    const all = ['bowled', 'caught', 'caught_and_bowled', 'hit_wicket', 'lbw', 'run_out', 'stumped'];
    expect(allowed).toEqual({ none: all, wd: ['hit_wicket', 'run_out', 'stumped'], nb: ['run_out'], b: ['run_out'], lb: ['run_out'] });
    for (const extra of EXTRAS) expect([...wicketsOn(extra, false)].sort()).toEqual(allowed[extra]);
  });

  it('allows only a run out on a free hit, on every kind of delivery (AC-17)', () => {
    for (const extra of EXTRAS) {
      expect(DISMISSALS.filter((type) => refused({ extra }, { type }, true) === null)).toEqual(['run_out']);
      expect(wicketsOn(extra, true)).toEqual(['run_out']);
    }
    expect(refused({}, { type: 'bowled' }, true)).toBe('On a free hit a batter can only be run out.');
  });

  it('lets only a run out have the non-striker out, or runs', () => {
    for (const type of DISMISSALS) {
      expect(refused({}, { type, playerOut: ns })).toBe(type === 'run_out' ? null : 'The non-striker can only be run out.');
      expect(refused({ runs: 1 }, { type })).toBe(type === 'run_out' ? null : 'Runs count with a wicket only for a run out.');
    }
  });

  it('takes a fielder only where there is one, and the bowler only for a run out', () => {
    expect(DISMISSALS.filter((type) => refused({}, { type, fielder: f }) === null).sort()).toEqual([...FIELDED].sort());
    expect(refused({}, { type: 'bowled', fielder: f })).toContain('has no fielder');
    for (const type of ['caught', 'stumped'] as const) expect(refused({}, { type, fielder: bw })).toContain('Caught and bowled');
    expect(refused({}, { type: 'run_out', fielder: bw })).toBeNull();
    expect(refused({ wicket: undefined, runs: 4 }, {})).toBeNull();
  });

  it('is checked by playBall', () => {
    const g = new Game(setup());
    const A = g.cfg.teams.A.xi, B = g.cfg.teams.B.xi;
    g.add(bringIn(g.state, A[0].id)).add(bringIn(g.state, A[1].id)).add(setBowler(g.state, B[0].id));
    expect(() => playBall(g.state, { runs: 0, extra: 'nb', boundary: false, wicket: { type: 'bowled', playerOut: A[0].id } })).toThrow('on this delivery');
    g.add(playBall(g.state, { runs: 0, extra: 'nb', boundary: false }));
    expect(() => playBall(g.state, { runs: 0, extra: 'none', boundary: false, wicket: { type: 'bowled', playerOut: A[0].id } })).toThrow('On a free hit');
  });
});

it('replays a match of 700 events in under 100 ms (AC-66)', () => {
  const g = new Game(setup({ overs: 50 }, 11));
  const A = g.cfg.teams.A.xi, B = g.cfg.teams.B.xi;
  const list = [...bringIn(g.state, A[0].id)];
  list.push({ innings: 1, kind: 'batter_in', payload: { player: A[1].id, end: 'non_striker' } });
  let over = 0;
  for (const innings of [1, 2]) {
    const [bat, bowl] = innings === 1 ? [A, B] : [B, A];
    if (innings === 2) for (const [i, end] of [[0, 'striker'], [1, 'non_striker']] as const) list.push({ innings, kind: 'batter_in', payload: { player: bat[i].id, end } });
    let st = 0;
    for (over = 0; over < 50; over++) {
      const bowler = bowl[over % 2].id;
      list.push({ innings, kind: 'bowler_change', payload: { bowler } });
      for (let i = 0; i < 6; i++) list.push({ innings, kind: 'ball', payload: { runs: 0, extra: 'none', boundary: false, striker: bat[st].id, nonStriker: bat[1 - st].id, bowler } });
      st = 1 - st;
    }
  }
  const events = rows(list);
  expect(events.length).toBeGreaterThanOrEqual(700);
  const times = Array.from({ length: 5 }, () => {
    const t = performance.now(), s = replay(g.cfg, events);
    calc(s, 0); calc(s, 1);
    expect(s.result?.kind).toBe('tie');
    return performance.now() - t;
  }).sort((x, y) => x - y);
  expect(times[2]).toBeLessThan(100);
});
