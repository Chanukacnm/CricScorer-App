// What a scorer can do. Each action checks the rules on the current state and returns the
// events to store. It changes nothing itself: the caller saves the events and replays.

import { calc, liveEvents, type Innings, type State } from './engine';
import type { BallPayload, EventDraft, MatchEvent, Wicket } from './types';

export interface BallInput { runs: number; extra: BallPayload['extra']; boundary: boolean; wicket?: Wicket }

/** Overs one bowler may bowl. */
export const quota = (s: State) => Math.ceil(s.cfg.overs / 5);

function open(s: State): Innings {
  if (s.result) throw new Error('The match is over. Undo the last ball to change it.');
  return s.inn[s.inn.length - 1];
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
  // Only the keeper can stump, so a stored keeper is used when no fielder is given.
  const bowling = s.cfg.teams[inn.bowl];
  const fielder = b.wicket?.fielder ?? (b.wicket?.type === 'stumped' ? bowling.keeper ?? undefined : undefined);
  if (fielder !== undefined && !bowling.xi.some((p) => p.id === fielder)) throw new Error('The fielder must be in the bowling side.');
  const wicket = b.wicket && { ...b.wicket, ...(fielder !== undefined && { fielder }) };
  return [{ innings: s.inn.length, kind: 'ball', payload: { ...b, wicket, striker, nonStriker, bowler: bowling.xi[inn.bw].id } }];
}

/** Brings a batter to the empty end. When both ends are empty, the striker's end is filled first. */
export function bringIn(s: State, player: string): EventDraft[] {
  const inn = open(s);
  if (inn.st !== null && inn.ns !== null) throw new Error('Both batters are already in.');
  const b = calc(s, s.inn.length - 1).B.find((x) => x.id === player);
  if (!b) throw new Error('This player is not in the batting side.');
  if (b.in) throw new Error(`${b.n} has already batted.`);
  return [{ innings: s.inn.length, kind: 'batter_in', payload: { player, end: inn.st === null ? 'striker' : 'non_striker' } }];
}

/** The first two players of the XI open the 2nd innings, until the scorer can choose them. Empty at any other time. */
export function openers(s: State): EventDraft[] {
  const inn = s.inn[s.inn.length - 1];
  if (s.inn.length < 2 || inn.ev.length || inn.st !== null || inn.ns !== null) return [];
  return (['striker', 'non_striker'] as const).map((end, i) => ({ innings: s.inn.length, kind: 'batter_in', payload: { player: batter(s, inn, i), end } }));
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

export function swapStrike(s: State): EventDraft[] {
  const inn = open(s);
  if (inn.st === null || inn.ns === null) throw new Error('Choose both batters first.');
  return [{ innings: s.inn.length, kind: 'swap', payload: {} }];
}

/** Choices that prepare the next ball. Undo removes them together with the action before them. */
const CHOICES: MatchEvent['kind'][] = ['batter_in', 'bowler_change', 'swap'];

/** The events that Undo removes, first one first: the last action and every choice after it. Empty when nothing was scored. */
export function undoEvents(events: MatchEvent[]): MatchEvent[] {
  const live = liveEvents(events);
  const i = live.findLastIndex((e) => !CHOICES.includes(e.kind));
  return i < 0 ? [] : live.slice(i);
}
