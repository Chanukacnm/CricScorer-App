// Reads a match for scoring, and saves one scorer action at a time.

import Dexie from 'dexie';
import { refuseWicket, undoEvents } from '../domain/actions';
import { battingFirst, liveEvents, MatchDataError, replay, type Side, type State } from '../domain/engine';
import { playerFigures, type PlayerFigures } from '../domain/leaders';
import { inningsScores, type InningsScore } from '../domain/standings';
import type { EventDraft, Match, MatchEvent, MatchResult, Player, Team } from '../domain/types';
import { assertCanChange, assertReady, fillBracket } from './knockout';
import { StaleMatchError } from './legacy';
import { create, get, MatchRuleError, now, put, RecordNotFoundError, update, validate, type NewRow } from './repo';
import { getDb, inside } from './schema';
import { loadTournament } from './tournaments';

/** `events` holds every stored event, the undone ones too: they keep their place in the order. */
export interface StoredMatch { m: State; events: MatchEvent[]; version: number }

/** What one action writes: its new events, or an undo from the event with this id. */
export type Change = { add: MatchEvent[] } | { undo: string };

export const readEvents = (matchId: string) =>
  getDb().matchEvents.where('[matchId+seq]').between([matchId, Dexie.minKey], [matchId, Dexie.maxKey]).toArray();

/** Each new event and each undone event adds one, and rows are never removed. So any change gives a new number. */
const versionOf = (events: MatchEvent[]) => events.length + events.filter((e) => e.deletedAt !== null).length;

const nextSeq = (events: MatchEvent[]) => (events.at(-1)?.seq ?? -1) + 1;

/** Full rows for new events, placed after `events`. */
export function toRows(matchId: string, events: MatchEvent[], drafts: EventDraft[]): MatchEvent[] {
  const ts = now(), from = nextSeq(events);
  return drafts.map((d, i) => ({
    ...d, id: crypto.randomUUID(), ownerId: null, createdAt: ts, updatedAt: ts, deletedAt: null, rev: 1, matchId, seq: from + i,
  }));
}

/** The same events, with all that Undo removes marked as deleted. */
export function markUndone(events: MatchEvent[]): MatchEvent[] {
  const gone = new Set(undoEvents(events).map((e) => e.id)), ts = now();
  return events.map((e) => (gone.has(e.id) ? { ...e, deletedAt: ts, updatedAt: ts, rev: e.rev + 1 } : e));
}

/** Add 1 when figuresOf() would give other numbers for an old match: then its balls are replayed. */
export const FIGURES_VERSION = 5;
/**
 * Figures of a finished match, kept on this device only: a big league has too many balls to read each time.
 * `at` is the time of its first ball that was not undone. A match can end with penalty runs and retirements only: then its first event.
 */
export interface Figures { v: number; rev: number; result: MatchResult; innings: InningsScore[]; players: PlayerFigures; at: string }
export function figuresOf(s: State, events: MatchEvent[]) {
  const live = liveEvents(events), first = live.find((e) => e.kind === 'ball') ?? live.at(0);
  if (!first) throw new MatchDataError(s.cfg.id, null, 'is finished but has no events');
  return { innings: inningsScores(s), players: playerFigures(s), at: first.createdAt };
}
export const figuresKey = (matchId: string) => `figures:${matchId}`;

/** The score of a match from its stored events. */
export async function readState(match: Match, events: MatchEvent[]): Promise<State> {
  const db = getDb();
  const [teams, players] = await Promise.all([
    db.teams.bulkGet([match.teamA, match.teamB]),
    db.players.bulkGet([...match.xiA, ...match.xiB]),
  ]);
  const names = new Map(players.filter((p): p is Player => !!p).map((p) => [p.id, p.fullName]));
  const side = (team: Team | undefined, id: string, xi: string[], keeper: string | null): Side => {
    if (!team) throw new MatchDataError(match.id, null, `team ${id} not found`);
    return {
      id, name: team.name, keeper,
      xi: xi.map((p) => {
        const name = names.get(p);
        if (name === undefined) throw new MatchDataError(match.id, null, `player ${p} not found`);
        return { id: p, name };
      }),
    };
  };
  const { tossWinner, tossDecision } = match;
  const toss = tossWinner && tossDecision ? { winner: tossWinner === match.teamA ? 'A' as const : 'B' as const, decision: tossDecision } : null;
  return replay({
    id: match.id, overs: match.overs, toss, first: toss && battingFirst(toss),
    teams: { A: side(teams[0], match.teamA, match.xiA, match.keeperA), B: side(teams[1], match.teamB, match.xiB, match.keeperB) },
  }, events);
}

/** Reads a match and its score in one transaction. Null when it does not exist or was removed. */
export async function loadMatch(matchId: string): Promise<StoredMatch | null> {
  const db = getDb();
  return db.transaction('r', [db.matches, db.matchEvents, db.teams, db.players], async () => {
    const match = await get('matches', matchId);
    if (!match || match.deletedAt !== null) return null;
    const events = await readEvents(matchId);
    return { m: await readState(match, events), events, version: versionOf(events) };
  });
}

/** What the setup steps decide about a match. */
export type MatchSetup = Pick<NewRow<'matches'>, 'teamA' | 'teamB' | 'overs' | 'ballType' | 'ground' | 'startsAt' | 'tossWinner'
  | 'tossDecision' | 'xiA' | 'xiB' | 'captainA' | 'captainB' | 'keeperA' | 'keeperB'>;

/** Stores a match setup, to continue later or to start scoring. `id` is a match saved before, or null. Returns the id. */
export async function saveSetup(id: string | null, setup: MatchSetup, status: 'scheduled' | 'live'): Promise<string> {
  // A live match without these could not be opened again.
  const { tossWinner, tossDecision, xiA, xiB } = setup;
  if (status === 'live' && (!tossWinner || !tossDecision || xiA.length < 2 || xiB.length < 2))
    throw new Error('Choose at least 2 players for each team and the toss before you start.');
  const db = getDb();
  return db.transaction('rw', [db.matches, db.teams, db.tournaments, db.tournamentTeams, db.outbox], async () => {
    if (id === null) return (await create('matches', {
      ...setup, status, tournamentId: null, stage: null, round: null, groupNo: null, bracketSlot: null, result: null, shareId: null, shareEnabled: false,
    })).id;
    const stored = await get('matches', id);
    if (stored?.status !== 'scheduled' || stored.deletedAt !== null) throw new Error('This match was already started or removed in another tab.');
    if (stored.tournamentId !== null) {
      const found = await loadTournament(stored.tournamentId);
      if (!found) throw new MatchRuleError('The tournament of this match was archived.');
      if (setup.overs !== found.tournament.overs || setup.ballType !== found.tournament.ballType)
        throw new MatchRuleError('The tournament sets the overs and the ball type.');
      if (![setup.teamA, setup.teamB].every((t) => found.teams.some((x) => x.id === t)))
        throw new MatchRuleError('Both teams must be in the tournament.');
      if (stored.groupNo !== null && ![setup.teamA, setup.teamB].every((t) => found.groups[stored.groupNo! - 1].includes(t)))
        throw new MatchRuleError('Both teams must be in the group of this match.');
      if (stored.stage === 'knockout' && (setup.teamA !== stored.teamA || setup.teamB !== stored.teamB)) throw new MatchRuleError('The draw sets the teams of this match. It may have changed: open the match again.');
      if (status === 'live') await assertReady(stored);
    }
    return (await update('matches', id, { ...setup, status })).id;
  });
}

/**
 * Saves one action and, when it ends or reopens the match, the status and result.
 * One transaction: a stopped or refused save changes nothing. `version` is the stored version
 * the action was made on; when another tab saved since then, StaleMatchError is thrown and
 * that tab's balls are kept. Returns the new version.
 */
export async function saveAction(matchId: string, version: number, change: Change): Promise<number> {
  const db = getDb();
  return db.transaction('rw', [db.matches, db.matchEvents, db.teams, db.players, db.tournaments, db.tournamentTeams, db.outbox, db.meta], async () => {
    const match = await inside(get('matches', matchId));
    if (!match || match.deletedAt !== null) throw new RecordNotFoundError('matches', matchId);
    if (match.status === 'scheduled' || match.result?.kind === 'walk_over') throw new MatchRuleError('This match has not started, or was decided by a walk-over.');
    const before = await inside(readEvents(matchId));
    if (versionOf(before) !== version) throw new StaleMatchError();

    let after: MatchEvent[];
    if ('undo' in change) {
      if (undoEvents(before)[0]?.id !== change.undo) throw new MatchDataError(matchId, null, 'only the last action can be undone');
      after = markUndone(before);
      for (const [i, e] of after.entries()) if (e !== before[i]) await inside(put(db, 'matchEvents', validate('matchEvents', e), 'delete'));
    } else {
      const from = nextSeq(before);
      const rows = change.add.map((e) => validate('matchEvents', e));
      rows.forEach((e, i) => {
        if (e.matchId !== matchId || e.seq !== from + i || e.deletedAt !== null) throw new MatchDataError(matchId, e.seq, 'is not the next event of this match');
      });
      // A write with a used id would replace a stored ball, and the check below would look at other balls than the stored ones.
      const ids = rows.map((e) => e.id);
      if (new Set(ids).size !== ids.length || (await db.matchEvents.bulkGet(ids)).some((e) => e)) throw new MatchDataError(matchId, from, 'has the id of another event');
      for (const e of rows) await inside(put(db, 'matchEvents', e, 'upsert'));
      after = [...before, ...rows];
    }

    const state = await inside(readState(match, after)), { result } = state;
    if ('add' in change) {
      // The replay knows which balls are free hits. A throw here also takes back the rows written above.
      const added = after.slice(before.length).filter((e) => e.kind === 'ball'), balls = state.inn.flatMap((i) => i.ev).slice(-added.length);
      added.forEach((e, i) => refuseWicket(e.payload, balls[i].free));
    }
    const status = !result ? 'live' : result.kind === 'no_result' || result.kind === 'abandoned' ? 'abandoned' : 'completed';
    // A super over takes the tie back, also when the same save finishes it.
    if (match.status !== status || ('add' in change && change.add.some((e) => e.kind === 'super_over_start'))) {
      if (match.status !== 'live') await inside(assertCanChange(match));
      const { rev } = await inside(update('matches', matchId, { status, result }));
      if (result) await db.meta.put({ key: figuresKey(matchId), value: { v: FIGURES_VERSION, rev, result, ...figuresOf(state, after) } satisfies Figures });
      if (match.tournamentId && match.stage === 'knockout') await inside(fillBracket(match.tournamentId));
    }
    return versionOf(after);
  });
}
