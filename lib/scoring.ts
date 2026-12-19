// Pure cricket scoring logic. Every number on screen is computed from the
// ball-by-ball event log, so Undo only has to remove the last event.

export type TeamKey = 'A' | 'B';
export type Extra = 'wd' | 'nb' | 'b' | 'lb';
export type WicketType = 'Bowled' | 'Caught' | 'LBW' | 'Run out' | 'Stumped' | 'Hit wicket';

export interface Wicket { t: WicketType; who: number }
export interface Ball { r: number; x: Extra | null; w: Wicket | null; st: number; ns: number; bw: number }
export interface Innings {
  bat: TeamKey; bowl: TeamKey; ev: Ball[];
  st: number | null; ns: number | null; bw: number | null; closed: boolean;
}
export interface Team { name: string; pl: string[] }
export interface Config { teams: Record<TeamKey, Team>; overs: number; first: TeamKey }
export interface Match { cfg: Config; inn: Innings[]; result: string | null; sample: boolean }

export interface BatStat { n: string; r: number; b: number; f: number; s: number; out: { t: WicketType; bw: string } | null; in: boolean }
export interface BowlStat { n: string; bl: number; r: number; w: number; m: number }
export interface Over { b: Ball[]; r: number; br: number; w: number; bw: number | null }
export interface LogLine { e: Ball; ball: string; bwn: string; btn: string; outn: string }
export interface Fow { wk: number; tot: number; n: string; ov: string }
export interface InningsCalc {
  B: BatStat[]; W: BowlStat[]; ext: Record<Extra, number>; overs: Over[]; cur: Over;
  log: LogLine[]; fow: Fow[]; order: number[]; tot: number; wk: number; legal: number;
  pr: number; prb: number; bat: string[]; bowl: string[];
}

export const TYPES: WicketType[] = ['Bowled', 'Caught', 'LBW', 'Run out', 'Stumped', 'Hit wicket'];
export const XN: Record<Extra, string> = { wd: 'Wide', nb: 'No ball', b: 'Bye', lb: 'Leg bye' };

export const ovs = (n: number) => `${Math.floor(n / 6)}.${n % 6}`;
export const pl = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const rate = (r: number, b: number) => (b ? ((r * 6) / b).toFixed(2) : '0.00');
export const other = (t: TeamKey): TeamKey => (t === 'A' ? 'B' : 'A');

export const mkInn = (bat: TeamKey): Innings => ({ bat, bowl: other(bat), ev: [], st: 0, ns: 1, bw: null, closed: false });
export const newMatch = (cfg: Config): Match => ({ cfg, inn: [mkInn(cfg.first)], result: null, sample: false });

const emptyOver = (): Over => ({ b: [], r: 0, br: 0, w: 0, bw: null });

export function calc(m: Match, k: number): InningsCalc {
  const inn = m.inn[k];
  if (!inn) throw new Error(`Innings ${k} does not exist`);
  const T = m.cfg.teams, bat = T[inn.bat].pl, bowl = T[inn.bowl].pl;
  const B: BatStat[] = bat.map(n => ({ n, r: 0, b: 0, f: 0, s: 0, out: null, in: false }));
  const W: BowlStat[] = bowl.map(n => ({ n, bl: 0, r: 0, w: 0, m: 0 }));
  const ext: Record<Extra, number> = { wd: 0, nb: 0, b: 0, lb: 0 };
  const overs: Over[] = [], log: LogLine[] = [], fow: Fow[] = [], order: number[] = [];
  let tot = 0, wk = 0, legal = 0, pr = 0, prb = 0, cur = emptyOver();
  const see = (i: number | null) => { if (i != null && !B[i].in) { B[i].in = true; order.push(i); } };

  for (const e of inn.ev) {
    see(e.st); see(e.ns);
    const w = W[e.bw], bt = B[e.st], x = e.x;
    if (!w || !bt) throw new Error(`Ball has unknown bowler ${e.bw} or batter ${e.st}`);
    const wd = x === 'wd', nb = x === 'nb', by = x === 'b' || x === 'lb';
    const add = e.r + (wd || nb ? 1 : 0), ball = `${Math.floor(legal / 6)}.${(legal % 6) + 1}`;
    tot += add; pr += add;
    if (wd) { ext.wd += add; w.r += add; cur.br += add; }
    else if (nb) { ext.nb++; w.r += add; cur.br += add; bt.r += e.r; bt.b++; }
    else if (by) { ext[x] += e.r; bt.b++; }
    else { bt.r += e.r; bt.b++; w.r += e.r; cur.br += e.r; }
    if (!x || nb) { if (e.r === 4) bt.f++; if (e.r === 6) bt.s++; }
    if (!wd) prb++;
    if (!wd && !nb) { legal++; w.bl++; }
    if (e.w) {
      wk++;
      B[e.w.who].out = { t: e.w.t, bw: bowl[e.bw] };
      if (e.w.t !== 'Run out') w.w++;
      fow.push({ wk, tot, n: bat[e.w.who], ov: ovs(legal) });
      pr = 0; prb = 0;
    }
    cur.b.push(e); cur.r += add; cur.bw = e.bw; if (e.w) cur.w++;
    log.push({ e, ball, bwn: bowl[e.bw], btn: bat[e.st], outn: e.w ? bat[e.w.who] : '' });
    if (!wd && !nb && legal % 6 === 0) {
      if (cur.br === 0) w.m++;
      overs.push(cur); cur = emptyOver();
    }
  }
  if (!inn.closed) { see(inn.st); see(inn.ns); }
  return { B, W, ext, overs, cur, log, fow, order, tot, wk, legal, pr, prb, bat, bowl };
}

export const target = (m: Match) => calc(m, 0).tot + 1;
export const quota = (m: Match) => Math.ceil(m.cfg.overs / 5);
export const extrasTotal = (e: Record<Extra, number>) => e.wd + e.nb + e.b + e.lb;

export function resultText(m: Match): string {
  const a = calc(m, 0), b = calc(m, 1), T = m.cfg.teams;
  const t1 = T[m.inn[0].bat].name, t2 = T[m.inn[1].bat].name;
  if (b.tot > a.tot) return `${t2} won by ${pl(b.bat.length - 1 - b.wk, 'wicket')}`;
  if (b.tot === a.tot) return 'Match tied';
  return `${t1} won by ${pl(a.tot - b.tot, 'run')}`;
}

function endCheck(m: Match) {
  const k = m.inn.length - 1, inn = m.inn[k], c = calc(m, k);
  const done = c.wk >= c.bat.length - 1 || c.legal >= m.cfg.overs * 6 || (k === 1 && c.tot >= target(m));
  if (!done) return;
  inn.closed = true;
  if (k === 0) m.inn.push(mkInn(inn.bowl));
  else m.result = resultText(m);
}

/** Records one delivery. Mutates the match passed in. */
export function addBall(m: Match, r: number, x: Extra | null, w: Wicket | null) {
  if (m.result) throw new Error('Match is over: no more balls can be added');
  const k = m.inn.length - 1, inn = m.inn[k];
  if (inn.st == null || inn.ns == null || inn.bw == null)
    throw new Error('Cannot score a ball before both batters and the bowler are chosen');
  inn.ev.push({ r, x, w, st: inn.st, ns: inn.ns, bw: inn.bw });
  let st: number | null = inn.st, ns: number | null = inn.ns;
  if (r % 2) [st, ns] = [ns, st];
  if (w) { if (st === w.who) st = null; else ns = null; }
  const c = calc(m, k);
  if (x !== 'wd' && x !== 'nb' && c.legal % 6 === 0) { [st, ns] = [ns, st]; inn.bw = null; }
  inn.st = st; inn.ns = ns;
  endCheck(m);
}

/** Removes the last delivery and restores who was batting and bowling. */
export function undo(m: Match) {
  let k = m.inn.length - 1;
  m.result = null;
  if (!m.inn[k].ev.length && k > 0) { m.inn.pop(); k--; }
  const inn = m.inn[k], e = inn.ev.pop();
  if (!e) return;
  inn.closed = false; inn.st = e.st; inn.ns = e.ns; inn.bw = e.bw;
}

export function chipLabel(e: Ball): { t: string; c: string } {
  if (e.w) return { t: 'W', c: 'cw' };
  if (e.x === 'wd' || e.x === 'nb') return { t: `${e.r ? e.r + 1 : ''}${e.x}`, c: 'cx' };
  if (e.x) return { t: `${e.r}${e.x}`, c: 'cx' };
  return { t: e.r === 0 ? '•' : String(e.r), c: e.r === 4 ? 'c4' : e.r === 6 ? 'c6' : '' };
}

export function desc(e: Ball): string {
  if (e.w) return `OUT! ${e.w.t.toLowerCase()}`;
  if (e.x === 'wd') return e.r ? `wide, ${pl(e.r, 'run')} taken` : 'wide';
  if (e.x === 'nb') return e.r ? `no ball, ${e.r === 4 ? 'FOUR' : e.r === 6 ? 'SIX' : pl(e.r, 'run')} off the bat` : 'no ball';
  if (e.x === 'b') return `${e.r} ${e.r === 1 ? 'bye' : 'byes'}`;
  if (e.x === 'lb') return `${e.r} ${e.r === 1 ? 'leg bye' : 'leg byes'}`;
  return e.r === 0 ? 'no run' : e.r === 4 ? 'FOUR' : e.r === 6 ? 'SIX' : pl(e.r, 'run');
}

export function dismissal(o: BatStat['out']): string {
  if (!o) return 'not out';
  const b = o.bw;
  switch (o.t) {
    case 'Bowled': return `b ${b}`;
    case 'Caught': return `ct b ${b}`;
    case 'LBW': return `lbw b ${b}`;
    case 'Stumped': return `st b ${b}`;
    case 'Hit wicket': return `hit wkt b ${b}`;
    case 'Run out': return 'run out';
  }
}

export function cardText(m: Match): string {
  const T = m.cfg.teams;
  let t = `${T.A.name} v ${T.B.name}, ${m.cfg.overs} overs\n`;
  m.inn.forEach((inn, k) => {
    const c = calc(m, k);
    t += `\n${T[inn.bat].name} ${c.tot}/${c.wk} (${ovs(c.legal)} ov)\n`;
    c.order.forEach(i => { const b = c.B[i]; t += `  ${b.n} ${dismissal(b.out)} ${b.r} (${b.b})\n`; });
    t += `  Extras ${extrasTotal(c.ext)}\n Bowling:\n`;
    c.W.filter(w => w.bl || w.r).forEach(w => { t += `  ${w.n} ${ovs(w.bl)}-${w.m}-${w.r}-${w.w}\n`; });
  });
  if (m.result) t += `\n${m.result}\n`;
  return t;
}

/** A deterministic, half-played sample match so the app opens mid-use. */
export function sampleMatch(): Match {
  const A = ['Arjun Mehta', 'Liam Carter', 'Kasun Perera', 'Owen Hughes', 'Ravi Nair', 'Sam Doyle', 'Dev Patel', 'Noah Brooks', 'Imran Qadir', 'Tom Ellis', 'Ben Ward'];
  const B = ['Marcus Lee', 'Dinesh Silva', 'Joel Grant', 'Harry Fox', 'Nimal Fernando', 'Ethan Shaw', 'Kabir Rao', 'Luke Hart', 'Zain Malik', 'Ollie Reid', 'Chris Penn'];
  const m = newMatch({ teams: { A: { name: 'Harbour Hawks', pl: A }, B: { name: 'Ridge Rovers', pl: B } }, overs: 10, first: 'A' });
  m.sample = true;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const outs: [number | 'wd' | 'nb' | 'lb' | 'W', number][] = [[0, 31], [1, 33], [2, 9], [3, 1], [4, 11], [6, 5], ['wd', 3], ['nb', 1], ['lb', 2], ['W', 5]];
  const tw = outs.reduce((a, o) => a + o[1], 0);
  const wt: WicketType[] = ['Bowled', 'Caught', 'Caught', 'LBW', 'Run out', 'Caught'];
  for (let g = 0; g < 500 && !m.result; g++) {
    const k = m.inn.length - 1, inn = m.inn[k], c = calc(m, k);
    if (k === 1 && c.legal >= 38 && inn.bw != null && inn.st != null && inn.ns != null) break;
    if (inn.st == null || inn.ns == null) {
      const nx = c.B.findIndex(b => !b.in);
      if (inn.st == null) inn.st = nx; else inn.ns = nx;
      continue;
    }
    if (inn.bw == null) {
      const pool = [10, 9, 8, 7, 6], last = c.overs.at(-1)?.bw;
      let i = c.overs.length % 5;
      if (pool[i] === last) i = (i + 1) % 5;
      inn.bw = pool[i];
      continue;
    }
    let r = rnd() * tw, o = outs[0];
    for (o of outs) { r -= o[1]; if (r <= 0) break; }
    const v = o[0];
    if (v === 'W') addBall(m, 0, null, { t: wt[Math.floor(rnd() * wt.length)], who: inn.st });
    else if (v === 'wd' || v === 'nb') addBall(m, 0, v, null);
    else if (v === 'lb') addBall(m, 1, 'lb', null);
    else addBall(m, v, null, null);
  }
  return m;
}
