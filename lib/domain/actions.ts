// What a scorer can do. Each action checks the rules on the current state and returns the
// events to store. It changes nothing itself: the caller saves the events and replays.

import { calc, liveEvents, mayBat, onlyHurtLeft, quotaOf, reduceBlocked, type Innings, type State } from './engine';
import { MAX_TARGET } from './schemas';
import type { BallPayload, Dismissal, EventDraft, MatchEvent, Wicket } from './types';

export interface BallInput { runs: number; extra: BallPayload['extra']; boundary: boolean; wicket?: Wicket; commentary?: string }

/** Overs one bowler may bowl in the innings that is open. */
export const quota = (s: State) => quotaOf(s.inn[s.inn.length - 1]);

function open(s: State): Innings {
  if (s.result) throw new Error('The match is over. Undo the last ball to change it.');
  return s.inn[s.inn.length - 1];
}

/** The ways to get out that have a fielder. For caught and bowled it is the bowler, so none is stored. */
export const FIELDED: readonly Dismissal[] = ['caught', 'run_out', 'stumped'];
/** The ways to get out on this kind of delivery. A free hit allows only a run out, also when it is a wide. */
export const wicketsOn = (extra: BallPayload['extra'], free: boolean): Dismissal[] =>
  free ? ['run_out'] : extra === 'none' ? ['bowled', 'caught', 'caught_and_bowled', 'lbw', 'run_out', 'stumped', 'hit_wicket']
    : extra === 'wd' ? ['stumped', 'run_out', 'hit_wicket'] : ['run_out'];

/** Throws when a new ball has a wicket that cannot happen. Replay does not call it: older matches must open. */
export function refuseWicket({ wicket, extra, runs, striker, bowler }: BallPayload, free: boolean) {
  if (!wicket) return;
  const { type, playerOut, fielder } = wicket;
  if (free && type !== 'run_out') throw new Error('On a free hit a batter can only be run out.');
  if (!wicketsOn(extra, free).includes(type)) throw new Error('A batter cannot get out in this way on this delivery.');
  if (type !== 'run_out' && playerOut !== striker) throw new Error('The non-striker can only be run out.');
  if (type !== 'run_out' && runs > 0) throw new Error('Runs count with a wicket only for a run out.');
  if (fielder !== undefined && !FIELDED.includes(type)) throw new Error('This way to get out has no fielder.');
  if (fielder === bowler && type !== 'run_out') throw new Error('The bowler cannot be this fielder. For a catch, choose "Caught and bowled".');
}

const batter = (s: State, inn: Innings, i: number) => s.cfg.teams[inn.bat].xi[i].id;

export function playBall(s: State, b: BallInput): EventDraft[] {
  const inn = open(s);
  if (inn.st === null || inn.ns === null || inn.bw === null)
    throw new Error('Choose both batters and the bowler before you score a ball.');
  if (!Number.isInteger(b.runs) || b.runs < 0 || b.runs > 7) throw new Error('Runs must be a whole number from 0 to 7.');
  const striker = batter(s, inn, inn.st), nonStriker = batter(s, inn, inn.ns);
  if (b.wicket && b.wicket.playerOut !== striker && b.wicket.playerOut !== nonStriker)
    throw new Error('The player who is out must be one of the two batters.');
  const bowling = s.cfg.teams[inn.bowl], fielder = b.wicket?.fielder;
  if (fielder !== undefined && !bowling.xi.some((p) => p.id === fielder)) throw new Error('The fielder must be in the bowling side.');
  const payload: BallPayload = { ...b, striker, nonStriker, bowler: bowling.xi[inn.bw].id };
  refuseWicket(payload, inn.free);
  return [{ innings: s.inn.length, kind: 'ball', payload }];
}

/** Brings a batter to the empty end. When both ends are empty, the striker's end is filled first. */
export function bringIn(s: State, player: string): EventDraft[] {
  const inn = open(s);
  if (inn.st !== null && inn.ns !== null) throw new Error('Both batters are already in.');
  const { B } = calc(s, s.inn.length - 1), b = B.find((x) => x.id === player);
  if (!b) throw new Error('This player is not in the batting side.');
  if (b.in && !b.hurt) throw new Error(`${b.n} has already batted.`);
  if (!mayBat(inn, B.indexOf(b))) throw new Error('Only 3 players of a side can bat in a super over.');
  return [{ innings: s.inn.length, kind: 'batter_in', payload: { player, end: inn.st === null ? 'striker' : 'non_striker' } }];
}

/** Why this bowler cannot bowl the next over, or null when they can. */
export function bowlerBlocked(s: State, player: string): 'bowled last' | 'quota done' | null {
  const c = calc(s, s.inn.length - 1), i = c.W.findIndex((w) => w.id === player);
  if (i < 0) throw new Error('This player is not in the bowling side.');
  if (c.overs.at(-1)?.bw === i) return 'bowled last';
  return Math.floor(c.W[i].bl / 6) >= quota(s) ? 'quota done' : null;
}

export function setBowler(s: State, player: string): EventDraft[] {
  open(s);
  if (calc(s, s.inn.length - 1).cur.b.length) throw new Error('The bowler can be changed only before the first ball of an over.');
  const why = bowlerBlocked(s, player);
  if (why) throw new Error(`This player cannot bowl this over (${why}).`);
  return [{ innings: s.inn.length, kind: 'bowler_change', payload: { bowler: player } }];
}

/** One of the two batters leaves. `hurt` is no wicket and they can come back; `out` is a wicket. */
export function retire(s: State, player: string, mode: 'hurt' | 'out'): EventDraft[] {
  const inn = open(s);
  if (inn.st === null || inn.ns === null) throw new Error('Choose both batters first.');
  if (player !== batter(s, inn, inn.st) && player !== batter(s, inn, inn.ns)) throw new Error('Only a batter who is in can retire.');
  return [{ innings: s.inn.length, kind: 'retire', payload: { player, mode } }];
}

/** 5 penalty runs. `side` is the side that gets them. */
export function penalty(s: State, side: 'batting' | 'bowling'): EventDraft[] {
  open(s);
  return [{ innings: s.inn.length, kind: 'penalty', payload: { side, runs: 5 } }];
}

/** Ends the innings when only retired hurt batters are left and none comes back. */
export function endInnings(s: State): EventDraft[] {
  if (!onlyHurtLeft(s, open(s))) throw new Error('Another batter can still come in.');
  return [{ innings: s.inn.length, kind: 'innings_end', payload: {} }];
}

/** Fewer overs. In the 2nd innings the scorer must also say what the target is: nothing is assumed. */
export function reduceOvers(s: State, overs: number, target?: number | 'keep'): EventDraft[] {
  open(s);
  const innings = s.inn.length;
  if (innings === 2 && target === undefined) throw new Error('Choose "Keep target" or type a new one.');
  if (typeof target === 'number' && (!Number.isInteger(target) || target < 1 || target > MAX_TARGET)) throw new Error(`The target must be a whole number from 1 to ${MAX_TARGET}.`);
  const payload = { innings, overs, ...(typeof target === 'number' && { revisedTarget: target }) }, why = reduceBlocked(s, payload);
  if (why) throw new Error(why);
  return [{ innings, kind: 'reduce', payload }];
}

/** Ends the match without a winner. */
export function stopMatch(s: State, kind: 'no_result' | 'abandoned', why: string): EventDraft[] {
  if (open(s).so) throw new Error('A super over cannot be stopped. Undo it, and the match is tied.');
  const reason = why.trim();
  if (!reason) throw new Error('Type the reason.');
  return [{ innings: s.inn.length, kind: 'result_override', payload: { kind, reason } }];
}

/** After a tie: one more over for each side. */
export function startSuperOver(s: State): EventDraft[] {
  if (s.result?.kind !== 'tie') throw new Error('A super over is only for a tied match.');
  return [{ innings: s.inn.length + 1, kind: 'super_over_start', payload: {} }];
}

export function swapStrike(s: State): EventDraft[] {
  const inn = open(s);
  if (inn.st === null || inn.ns === null) throw new Error('Choose both batters first.');
  return [{ innings: s.inn.length, kind: 'swap', payload: {} }];
}

/** Choices that prepare the next ball. Undo removes them together with the action before them. */
const CHOICES: MatchEvent['kind'][] = ['batter_in', 'bowler_change', 'swap'];

/** The events that Undo removes, first one first: the last action and every choice after it. Before the first ball of the match or of a super over, only the last choice. */
export function undoEvents(events: MatchEvent[]): MatchEvent[] {
  const live = liveEvents(events);
  const i = live.findLastIndex((e) => !CHOICES.includes(e.kind));
  return live.slice(i < 0 || live[i].kind === 'super_over_start' ? -1 : i);
}
