// Scoring engine v2. Replays the stored events of a match (player ids) into its state.
// Pure: no storage and no screen code. Every number on screen comes from replay() and calc().
//
// Rules about what a scorer may do are in ./actions.ts, not here: a stored match must still
// open when a newer rule would refuse one of its balls. Only events that cannot be applied
// at all stop the replay, with a MatchDataError.

import { extrasTotal, other, ovs, pl, rate, XN, type Extra, type TeamKey } from './scoring';
import type { BallPayload, Dismissal, MatchEvent, MatchResult, TossDecision } from './types';

export { ovs, pl, rate, XN, type Extra };

export interface Person { id: string; name: string }
export interface Side { id: string; name: string; xi: Person[]; keeper: string | null }
/** What must be known before the first event. `first` is null for matches made without a toss. */
export interface Setup { id: string; teams: Record<TeamKey, Side>; overs: number; first: TeamKey | null; toss?: Toss | null }
export interface Toss { winner: TeamKey; decision: TossDecision }

/** One delivery. Players are positions in the playing XI of their side. */
export interface Ball {
  r: number; x: Extra | null; boundary: boolean;
  /** It was a free hit. */
  free: boolean;
  note: string | null;
  w: { t: Dismissal; who: number; fielder: number | null } | null;
  st: number; ns: number; bw: number;
}
/** What happened between two balls. `at`: how many balls were bowled before it. `st` and `ns` were at the crease. */
export type Mark = { at: number } & ({ k: 'pen'; runs: number } | { k: 'hurt' | 'out'; who: number; st: number | null; ns: number | null });
export interface Innings {
  /** The number of the super over, or 0 for the two main innings. */
  so: number;
  /** Most overs. A reduction makes it less than the overs of the match. */
  overs: number;
  bat: TeamKey; bowl: TeamKey; ev: Ball[]; marks: Mark[];
  /** Batters who are retired hurt and did not come back. */
  away: number[];
  /** Penalty runs that the bowling side gets when it bats next. */
  owe: number;
  /** Closed because no batter was left. */
  allOut: boolean;
  st: number | null; ns: number | null; bw: number | null; closed: boolean;
  tot: number; wk: number; legal: number;
  /** The next ball is a free hit: a no ball, and no legal ball after it yet. */
  free: boolean;
}
/** `revised` is the target that the scorer typed after a reduction. */
export interface State { cfg: Setup; inn: Innings[]; revised: number | null; result: MatchResult | null }

export interface Out { t: Dismissal | 'retired_out'; bw: string; fielder: string | null; byKeeper: boolean }
export interface BatStat { id: string; n: string; r: number; b: number; f: number; s: number; out: Out | null; in: boolean; hurt: boolean }
export interface BowlStat { id: string; n: string; bl: number; r: number; w: number; m: number }
export interface Over { b: Ball[]; r: number; br: number; w: number; bw: number | null }
export interface LogLine { e: Ball; ball: string; bwn: string; btn: string; outn: string }
export interface Fow { wk: number; tot: number; n: string; ov: string }
export interface InningsCalc {
  B: BatStat[]; W: BowlStat[]; ext: Record<Extra, number>; overs: Over[]; cur: Over;
  log: LogLine[]; fow: Fow[]; order: number[]; tot: number; wk: number; legal: number;
  /** Penalty runs. They are in `tot`, but not in `ext`, an over or the partnership. */
  pen: number;
  /** Runs and balls of the current partnership. */
  pr: number; prb: number;
}

/** The stored events of a match cannot be scored. Names the match and the event. */
export class MatchDataError extends Error {
  constructor(readonly matchId: string, readonly seq: number | null, why: string) {
    super(`Match ${matchId}${seq === null ? '' : `, event ${seq}`}: ${why}`);
    this.name = 'MatchDataError';
  }
}

export const battingFirst = (t: Toss): TeamKey => (t.decision === 'bat' ? t.winner : other(t.winner));

/** The toss line of the scorecard. Null for matches made without a toss. */
export const tossText = ({ toss, teams }: Setup) => (toss ? `${teams[toss.winner].name} won the toss and chose to ${toss.decision}` : null);

export const isLegal = (b: Ball) => b.x !== 'wd' && b.x !== 'nb';
const added = (b: Ball) => b.r + (isLegal(b) ? 0 : 1);

const newInnings = (bat: TeamKey, overs: number, so = 0): Innings =>
  ({ so, overs, bat, bowl: other(bat), ev: [], marks: [], away: [], owe: 0, allOut: false, st: null, ns: null, bw: null, closed: false, tot: 0, wk: 0, legal: 0, free: false });

/** The target of the side that bats second, in the match or in the super over that innings k is part of. */
export const target = (s: State, k = s.inn.length - 1) => (k < 2 ? s.revised : null) ?? s.inn[k - (k % 2)].tot + 1;

function winOrTie(s: State): MatchResult {
  const [a, b] = s.inn.slice(-2), { so } = b, side = (i: Innings) => s.cfg.teams[i.bat];
  const short = target(s) - 1 - b.tot; // a revised target decides, not the runs of the first side
  if (so) {
    if (short === 0) return { kind: 'tie', text: `Match tied, ${so > 1 ? `${so} super overs` : 'super over'} tied` };
    const won = side(short > 0 ? a : b);
    return { kind: 'win', winner: won.id, text: `Match tied. ${won.name} won ${so > 1 ? `super over ${so}` : 'the super over'}` };
  }
  if (short === 0) return { kind: 'tie', text: 'Match tied' };
  if (short > 0) return { kind: 'win', winner: side(a).id, text: `${side(a).name} won by ${pl(short, 'run')}` };
  return { kind: 'win', winner: side(b).id, text: `${side(b).name} won by ${pl(side(b).xi.length - 1 - b.wk, 'wicket')}` };
}

const isOut = (inn: Innings, i: number) => inn.ev.some((b) => b.w?.who === i) || inn.marks.some((x) => x.k === 'out' && x.who === i);

/** Batters who are or were in. */
const batted = (inn: Innings) => new Set([inn, ...inn.ev, ...inn.marks.filter((x) => x.k !== 'pen')].flatMap((x) => [x.st, x.ns]).filter((i) => i !== null));
/** The most batters and wickets of a side in a super over. */
const SO_BATTERS = 3, SO_WICKETS = 2;
/** A batter can come in: not in yet, or retired hurt. In a super over only 3 different players bat. */
export function mayBat(inn: Innings, i: number): boolean {
  const seen = batted(inn);
  return inn.away.includes(i) || (!seen.has(i) && !(inn.so && seen.size >= SO_BATTERS));
}

/** A batter is needed, and only batters who are retired hurt are left. */
export const onlyHurtLeft = (s: State, inn: Innings) => (inn.st === null || inn.ns === null) && inn.away.length > 0
  && s.cfg.teams[inn.bat].xi.every((_, i) => inn.away.includes(i) || !mayBat(inn, i));

/** Overs one bowler may bowl in this innings. */
export const quotaOf = (inn: Innings) => Math.ceil(inn.overs / 5);

/** Overs of this innings that are over or have started. */
export const oversStarted = ({ legal, ev }: Innings) => Math.ceil(legal / 6) + (legal % 6 === 0 && ev.length > 0 && !isLegal(ev[ev.length - 1]) ? 1 : 0);

/** Why the overs cannot be reduced like this, or null when they can. */
export function reduceBlocked(s: State, { innings, overs, revisedTarget }: { innings: number; overs: number; revisedTarget?: number }): string | null {
  const inn = s.inn[s.inn.length - 1], started = oversStarted(inn);
  if (innings !== s.inn.length || innings > 2) return 'Only the overs of the innings that is open can be reduced.';
  if (!Number.isInteger(overs) || overs < 1 || overs >= inn.overs) return `The new overs must be a whole number, 1 or more and less than ${inn.overs}.`;
  if (overs < started) return `${pl(started, 'over')} of this innings started already, so the new overs cannot be less.`;
  if (revisedTarget !== undefined && innings === 1) return 'A new target is only for the 2nd innings.';
  return null;
}

/** The line about a reduction of innings k, or null. */
export function reducedText(s: State, k: number): string | null {
  const { overs, so } = s.inn[k];
  if (so) return null;
  if (k === 1 && s.revised !== null) return `Target revised to ${s.revised} from ${pl(overs, 'over')}`;
  return overs < s.cfg.overs ? `Reduced to ${pl(overs, 'over')}` : null;
}

/** The name of innings k, for headings. */
export function inningsName(s: State, k: number): string {
  const { so } = s.inn[k], half = k % 2 ? '2nd innings' : '1st innings';
  return so ? `Super over${so > 1 ? ` ${so}` : ''}, ${half}` : half;
}

const LOST = 'a batter who is not out was replaced at the crease';

/** Events that still count, in order. */
export const liveEvents = (events: MatchEvent[]) =>
  events.filter((e) => e.deletedAt === null).sort((a, b) => a.seq - b.seq);

/** Who bats first when the toss is not stored: the side of the first batter. */
function firstSide(cfg: Setup, live: MatchEvent[]): TeamKey {
  if (cfg.first) return cfg.first;
  const e = live.find((x) => x.kind === 'batter_in' || x.kind === 'ball');
  const player = e?.kind === 'batter_in' ? e.payload.player : e?.kind === 'ball' ? e.payload.striker : null;
  const side = (['A', 'B'] as const).find((k) => cfg.teams[k].xi.some((p) => p.id === player));
  if (!side) throw new MatchDataError(cfg.id, e?.seq ?? null, 'cannot tell which team bats first');
  return side;
}

export function replay(cfg: Setup, events: MatchEvent[]): State {
  const live = liveEvents(events);
  const s: State = { cfg, inn: [newInnings(firstSide(cfg, live), cfg.overs)], revised: null, result: null };
  // Version 1 stores a new batter plus a swap as two 'batter_in' events, so for one event a batter
  // who is not out can be off the crease. They must be back before anything else happens.
  let moving: number | null = null;
  for (const e of live) {
    const fail = (why: string): never => { throw new MatchDataError(cfg.id, e.seq, why); };
    if (e.matchId !== cfg.id) fail(`belongs to match ${e.matchId}`);
    if (e.kind === 'super_over_start') {
      const last = s.inn[s.inn.length - 1];
      if (s.result?.kind !== 'tie' || s.inn.length % 2 || !last.closed) fail('a super over can start only after a tie');
      if (e.innings !== s.inn.length + 1) fail(`starts innings ${e.innings}, but innings ${s.inn.length + 1} is next`);
      s.result = null;
      s.inn.push(newInnings(last.bat, 1, last.so + 1)); // the side that batted last bats first
      continue;
    }
    if (s.result) fail(`a '${e.kind}' event after the match ended`);
    if (e.innings !== s.inn.length) fail(`is for innings ${e.innings}, but innings ${s.inn.length} is open`);
    const inn = s.inn[s.inn.length - 1];
    const pos = (key: TeamKey, id: string) => {
      const i = cfg.teams[key].xi.findIndex((p) => p.id === id);
      return i >= 0 ? i : fail(`player ${id} is not in the playing XI of ${cfg.teams[key].name}`);
    };
    if (moving !== null && e.kind !== 'batter_in') fail(LOST);
    switch (e.kind) {
      case 'batter_in': {
        const i = pos(inn.bat, e.payload.player);
        if (isOut(inn, i)) fail(`player ${e.payload.player} is already out`);
        const [to, from] = e.payload.end === 'striker' ? (['st', 'ns'] as const) : (['ns', 'st'] as const);
        if (inn[to] === i) fail(`player ${e.payload.player} is already at that end`);
        if (inn.so && i !== inn[from] && !mayBat(inn, i)) fail(`player ${e.payload.player} would be batter ${SO_BATTERS + 1} of a super over`);
        if (inn[from] === i) inn[from] = null;
        if (moving !== null && moving !== i) fail(LOST);
        moving = inn[to];
        inn[to] = i;
        inn.away = inn.away.filter((x) => x !== i);
        break;
      }
      case 'bowler_change': {
        const i = pos(inn.bowl, e.payload.bowler);
        if (inn.so && inn.ev.length && i !== inn.bw) fail('a super over has 1 bowler for each side');
        inn.bw = i;
        break;
      }
      case 'swap':
        [inn.st, inn.ns] = [inn.ns, inn.st];
        break;
      case 'ball':
        applyBall(s, inn, toBall(e.payload, inn, pos, fail));
        break;
      case 'retire': {
        const { player, mode } = e.payload, who = pos(inn.bat, player), { st, ns } = inn;
        if (who !== st && who !== ns) fail(`player ${player} is not at the crease`);
        inn.marks.push({ at: inn.ev.length, k: mode, who, st, ns });
        if (who === st) inn.st = null; else inn.ns = null;
        if (mode === 'out') inn.wk++; else inn.away.push(who);
        endIfDone(s, inn);
        break;
      }
      case 'penalty': {
        const { side, runs } = e.payload;
        if (side === 'batting') addPenalty(inn, runs);
        else if (s.inn.length % 2) inn.owe += runs;
        else {
          addPenalty(s.inn[s.inn.length - 2], runs);
          if (!inn.so && s.revised !== null) s.revised += runs;
        }
        endIfDone(s, inn);
        break;
      }
      case 'innings_end':
        if (!onlyHurtLeft(s, inn)) fail('the innings cannot end, another batter can come in');
        endIfDone(s, inn, true);
        break;
      case 'reduce': {
        const { overs, revisedTarget } = e.payload, why = reduceBlocked(s, e.payload);
        if (why) fail(why);
        inn.overs = overs;
        // A bowler who is chosen but has not started this over can be over the new quota. Then the scorer chooses again.
        if (inn.bw !== null && oversStarted(inn) * 6 === inn.legal && inn.ev.filter((b) => b.bw === inn.bw && isLegal(b)).length >= quotaOf(inn) * 6) inn.bw = null;
        if (revisedTarget !== undefined) s.revised = revisedTarget;
        endIfDone(s, inn);
        break;
      }
      case 'result_override':
        if (inn.so) fail('a super over cannot be stopped, the match is tied without it');
        s.result = { ...e.payload };
        break;
      default:
        fail(`the engine has no rule for a '${(e as MatchEvent).kind}' event`);
    }
  }
  if (moving !== null) throw new MatchDataError(cfg.id, live[live.length - 1].seq, LOST);
  return s;
}

type Pos = (key: TeamKey, id: string) => number;
function toBall(p: BallPayload, inn: Innings, pos: Pos, fail: (why: string) => never): Ball {
  const b: Ball = {
    r: p.runs, x: p.extra === 'none' ? null : p.extra, boundary: p.boundary, w: null, free: inn.free, note: p.commentary ?? null,
    st: pos(inn.bat, p.striker), ns: pos(inn.bat, p.nonStriker), bw: pos(inn.bowl, p.bowler),
  };
  if (b.st === b.ns) fail('the striker and the non-striker are the same player');
  if (b.st !== inn.st || b.ns !== inn.ns) fail('its batters are not the batters at the crease');
  if (b.bw !== inn.bw) fail('its bowler is not the bowler of this over');
  if (p.wicket) {
    const who = pos(inn.bat, p.wicket.playerOut);
    if (who !== b.st && who !== b.ns) fail('the player who is out is not at the crease');
    b.w = { t: p.wicket.type, who, fielder: p.wicket.fielder === undefined ? null : pos(inn.bowl, p.wicket.fielder) };
  }
  return b;
}

function addPenalty(inn: Innings, runs: number) {
  inn.marks.push({ at: inn.ev.length, k: 'pen', runs });
  inn.tot += runs;
}

/** Adds one ball: score, strike, end of over, end of innings and result. */
function applyBall(s: State, inn: Innings, b: Ball) {
  inn.ev.push(b);
  inn.tot += added(b);
  if (isLegal(b)) inn.legal++;
  if (b.x !== 'wd') inn.free = b.x === 'nb';
  if (b.r % 2) [inn.st, inn.ns] = [inn.ns, inn.st];
  if (b.w) {
    inn.wk++;
    if (inn.st === b.w.who) inn.st = null; else inn.ns = null;
  }
  if (isLegal(b) && inn.legal % 6 === 0) {
    [inn.st, inn.ns] = [inn.ns, inn.st];
    inn.bw = null;
  }
  endIfDone(s, inn);
}

/** Closes the innings when it is over, and gives the result or opens the next innings. `noBatter`: the scorer ended it. */
function endIfDone(s: State, inn: Innings, noBatter = false) {
  const chasing = s.inn.length % 2 === 0, last = s.cfg.teams[inn.bat].xi.length - 1;
  const allOut = noBatter || inn.wk >= (inn.so ? Math.min(SO_WICKETS, last) : last);
  if (!allOut && inn.legal < inn.overs * 6 && !(chasing && inn.tot >= target(s))) return;
  inn.closed = true;
  inn.allOut = allOut;
  if (chasing) { s.result = winOrTie(s); return; }
  const next = newInnings(inn.bowl, inn.overs, inn.so);
  s.inn.push(next);
  if (!inn.owe) return;
  addPenalty(next, inn.owe);
  endIfDone(s, next); // the penalty runs alone can pass the target
}

const emptyOver = (): Over => ({ b: [], r: 0, br: 0, w: 0, bw: null });

/** All figures of innings k (0 = first). */
export function calc(s: State, k: number): InningsCalc {
  const inn = s.inn[k];
  if (!inn) throw new Error(`Innings ${k + 1} does not exist`);
  const bat = s.cfg.teams[inn.bat].xi, bowl = s.cfg.teams[inn.bowl].xi, keeper = s.cfg.teams[inn.bowl].keeper;
  const B: BatStat[] = bat.map((p, i) => ({ id: p.id, n: p.name, r: 0, b: 0, f: 0, s: 0, out: null, in: false, hurt: inn.away.includes(i) }));
  const W: BowlStat[] = bowl.map((p) => ({ id: p.id, n: p.name, bl: 0, r: 0, w: 0, m: 0 }));
  const ext: Record<Extra, number> = { wd: 0, nb: 0, b: 0, lb: 0 };
  const overs: Over[] = [], log: LogLine[] = [], fow: Fow[] = [], order: number[] = [];
  let tot = 0, wk = 0, legal = 0, pen = 0, pr = 0, prb = 0, cur = emptyOver();
  const see = (i: number | null) => { if (i !== null && !B[i].in) { B[i].in = true; order.push(i); } };

  const marksAt = (at: number) => {
    for (const x of inn.marks) {
      if (x.at !== at) continue;
      if (x.k === 'pen') { tot += x.runs; pen += x.runs; continue; }
      see(x.st); see(x.ns);
      pr = 0; prb = 0;
      if (x.k === 'hurt') continue;
      wk++;
      B[x.who].out = { t: 'retired_out', bw: '', fielder: null, byKeeper: false };
      fow.push({ wk, tot, n: B[x.who].n, ov: ovs(legal) });
    }
  };

  for (const [at, e] of inn.ev.entries()) {
    marksAt(at);
    see(e.st); see(e.ns);
    const w = W[e.bw], bt = B[e.st], add = added(e), ok = isLegal(e), bye = e.x === 'b' || e.x === 'lb';
    const ball = `${Math.floor(legal / 6)}.${(legal % 6) + 1}`;
    tot += add; pr += add; cur.r += add;
    if (e.x === 'wd') ext.wd += add;
    else {
      bt.b++; prb++;
      if (e.x === 'nb') ext.nb++;
      if (bye) ext[e.x as 'b' | 'lb'] += e.r;
      else {
        bt.r += e.r;
        if (e.boundary && e.r === 4) bt.f++;
        if (e.boundary && e.r === 6) bt.s++;
      }
    }
    if (!bye) { w.r += add; cur.br += add; }
    if (ok) { legal++; w.bl++; }
    if (e.w) {
      const f = e.w.fielder === null ? null : bowl[e.w.fielder];
      wk++; cur.w++;
      B[e.w.who].out = { t: e.w.t, bw: w.n, fielder: f && f.name, byKeeper: f !== null && f.id === keeper };
      if (e.w.t !== 'run_out') w.w++;
      fow.push({ wk, tot, n: B[e.w.who].n, ov: ovs(legal) });
      pr = 0; prb = 0;
    }
    cur.b.push(e); cur.bw = e.bw;
    log.push({ e, ball, bwn: w.n, btn: bt.n, outn: e.w ? B[e.w.who].n : '' });
    if (ok && legal % 6 === 0) {
      if (cur.br === 0) w.m++;
      overs.push(cur); cur = emptyOver();
    }
  }
  marksAt(inn.ev.length);
  see(inn.st); see(inn.ns);
  return { B, W, ext, overs, cur, log, fow, order, tot, wk, legal, pen, pr, prb };
}

/** Scorecard text of how a batter got out. Without a stored fielder it stays as in version 1. */
export function dismissal(o: Out | null, hurt = false): string {
  if (!o) return hurt ? 'retired hurt' : 'not out';
  const f = o.fielder && `${o.byKeeper ? '†' : ''}${o.fielder}`;
  switch (o.t) {
    case 'bowled': return `b ${o.bw}`;
    case 'caught': return f ? `c ${f} b ${o.bw}` : `ct b ${o.bw}`;
    case 'caught_and_bowled': return `c & b ${o.bw}`;
    case 'lbw': return `lbw b ${o.bw}`;
    case 'stumped': return f ? `st ${f} b ${o.bw}` : `st b ${o.bw}`;
    case 'hit_wicket': return `hit wkt b ${o.bw}`;
    case 'retired_out': return 'retired out';
    case 'run_out': return f ? `run out (${f})` : 'run out';
  }
}

/** Names of the ways to get out, in the order of the Wicket form. */
export const WICKET_NAMES: Record<Dismissal, string> = {
  bowled: 'Bowled', caught: 'Caught', caught_and_bowled: 'Caught and bowled', lbw: 'LBW',
  run_out: 'Run out', stumped: 'Stumped', hit_wicket: 'Hit wicket',
};

/** All extras of an innings, with the penalty runs. */
export const allExtras = (c: InningsCalc) => extrasTotal(c.ext) + c.pen;

export const resultText = (r: MatchResult) =>
  ('text' in r ? r.text : r.kind === 'walk_over' ? r.reason : `${r.kind === 'no_result' ? 'No result' : 'Match abandoned'}: ${r.reason}`);

/** Short text and colour class of one ball. */
export function chipLabel(e: Ball): { t: string; c: string } {
  if (e.w) return { t: 'W', c: 'cw' };
  if (e.x === 'wd' || e.x === 'nb') return { t: `${e.r ? e.r + 1 : ''}${e.x}`, c: 'cx' };
  if (e.x) return { t: `${e.r}${e.x}`, c: 'cx' };
  return { t: e.r === 0 ? '•' : String(e.r), c: !e.boundary ? '' : e.r === 4 ? 'c4' : e.r === 6 ? 'c6' : '' };
}

/** What happened on a ball without a wicket, for the ball by ball list. */
export function desc(e: Ball): string {
  const hit = e.boundary && e.r === 4 ? 'FOUR' : e.boundary && e.r === 6 ? 'SIX' : pl(e.r, 'run');
  switch (e.x) {
    case 'wd': return e.r ? `wide, ${pl(e.r, 'run')} taken` : 'wide';
    case 'nb': return e.r ? `no ball, ${hit} off the bat` : 'no ball';
    case 'b': return pl(e.r, 'bye');
    case 'lb': return pl(e.r, 'leg bye');
    case null: return e.r ? hit : 'no run';
  }
}

/** The whole scorecard as plain text, for copying. */
export function cardText(s: State): string {
  const T = s.cfg.teams;
  let t = `${T.A.name} v ${T.B.name}, ${s.cfg.overs} overs\n`;
  if (s.cfg.toss) t += `${tossText(s.cfg)}\n`;
  s.inn.forEach((inn, k) => {
    const c = calc(s, k);
    t += `\n${T[inn.bat].name}${inn.so ? ` · ${inningsName(s, k)}` : ''} ${c.tot}/${c.wk} (${ovs(c.legal)} ov)\n`;
    const reduced = reducedText(s, k);
    if (reduced) t += `  ${reduced}\n`;
    for (const i of c.order) t += `  ${c.B[i].n} ${dismissal(c.B[i].out, c.B[i].hurt)} ${c.B[i].r} (${c.B[i].b})\n`;
    t += `  Extras ${allExtras(c)}\n Bowling:\n`;
    for (const w of c.W) if (w.bl || w.r) t += `  ${w.n} ${ovs(w.bl)}-${w.m}-${w.r}-${w.w}\n`;
  });
  return s.result ? `${t}\n${resultText(s.result)}\n` : t;
}
