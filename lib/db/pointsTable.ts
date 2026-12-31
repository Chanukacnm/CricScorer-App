// The points tables of a tournament, worked out from its finished matches each time.
import Dexie from 'dexie';
import { liveEvents, MatchDataError } from '../domain/engine';
import type { PlayerFigures } from '../domain/leaders';
import { standings, type FinishedMatch, type Standing } from '../domain/standings';
import type { Match, MatchResult } from '../domain/types';
import { FIGURES_VERSION, figuresKey, figuresOf, readEvents, readState, type Figures } from './matchStore';
import { listMatches, type MatchFilter } from './repo';
import { getDb, inside } from './schema';
import { loadTournament } from './tournaments';

/** `groups` has a table for each group; a league is one group. `broken` is a finished match that cannot be counted. Then there is no table: it would be wrong. */
export type PointsTable = { groups: Standing[][]; finished: number } | { broken: Match };

/** Not the text: it has the team names, which can change after the match. */
const sameResult = (a: MatchResult | null, b: MatchResult) =>
  a?.kind === b.kind && ('winner' in a ? a.winner : null) === ('winner' in b ? b.winner : null);

/** A finished match with the figures of its players, and the time of its first ball. A walk-over has no ball. */
export type CountedMatch = FinishedMatch & { players: PlayerFigures; at: string | null };

/** Any later change of the match, such as Undo, gives it a new rev. Then its balls are replayed. */
const isCurrent = (f: Figures | undefined, m: Match, result: MatchResult) => f?.v === FIGURES_VERSION && f.rev === m.rev && sameResult(f.result, result);
/** The match has a scorecard. It can be one that stopped early, also before its first ball. */
const hasScore = (r: MatchResult | null) => r !== null && r.kind !== 'walk_over';

async function replayed(match: Match, result: MatchResult) {
  const events = await inside(readEvents(match.id)), s = await inside(readState(match, events));
  if (!sameResult(s.result, result)) throw new MatchDataError(match.id, null, 'the stored result is not the result of its balls');
  return figuresOf(s, events);
}

/** The saved figures of each match, in one read. */
const savedFigures = async (matches: Match[]) =>
  (await getDb().meta.bulkGet(matches.map((m) => figuresKey(m.id)))).map((row) => row?.value as Figures | undefined);

/** Stores the figures of finished matches that have none, or old ones, once. Replaying a big league at each visit takes seconds. */
export async function keepFigures(filter: MatchFilter): Promise<void> {
  const db = getDb(), matches = (await listMatches(filter)).filter((m) => hasScore(m.result));
  const saved = await savedFigures(matches);
  for (const { id } of matches.filter((m, i) => !isCurrent(saved[i], m, m.result!))) {
    // One short transaction for each match, so that scoring in another tab does not wait.
    await db.transaction('rw', [db.matches, db.matchEvents, db.teams, db.players, db.meta], async () => {
      const m = await db.matches.get(id);
      if (!m?.result || !hasScore(m.result)) return;
      await db.meta.put({ key: figuresKey(id), value: { v: FIGURES_VERSION, rev: m.rev, result: m.result, ...(await inside(replayed(m, m.result))) } satisfies Figures });
    }).catch((e) => { if (!(e instanceof MatchDataError)) throw e; }); // the tables name a broken match
  }
}

async function finishedMatch(match: Match, saved: Figures | undefined): Promise<CountedMatch> {
  const { teamA, teamB, result } = match;
  if (!result) throw new MatchDataError(match.id, null, 'is finished but has no result');
  if (!hasScore(result)) {
    if (liveEvents(await readEvents(match.id)).some((e) => e.kind === 'ball')) throw new MatchDataError(match.id, null, `has balls, but its result is '${result.kind}'`);
    return { teamA, teamB, result, innings: [], players: { bat: [], bowl: [], field: [] }, at: null };
  }
  if (saved && isCurrent(saved, match, result)) return { teamA, teamB, result, innings: saved.innings, players: saved.players, at: saved.at };
  return { teamA, teamB, result, ...(await inside(replayed(match, result))) };
}

/** Counts the finished matches one by one. Returns the first one that cannot be counted, or null. */
export async function countMatches(matches: Match[], what: string, count: (m: Match, one: CountedMatch) => unknown): Promise<Match | null> {
  const done = matches.filter((m) => m.status !== 'scheduled' && m.status !== 'live'), saved = await inside(savedFigures(done));
  for (const [i, m] of done.entries()) {
    try {
      await inside(count(m, await inside(finishedMatch(m, saved[i]))));
    } catch (e) {
      if (e instanceof Dexie.DexieError) throw e; // the database failed, not this match
      console.error(`CricScorer: this match cannot be counted in the ${what}`, m.id, e);
      return m;
    }
  }
  return null;
}

/** Null when the tournament does not exist or was archived. */
export async function loadPointsTable(tournamentId: string): Promise<PointsTable | null> {
  const db = getDb();
  return db.transaction('r', [db.tournaments, db.tournamentTeams, db.teams, db.players, db.matches, db.matchEvents, db.meta], async () => {
    const found = await inside(loadTournament(tournamentId));
    if (!found) return null;
    const done: FinishedMatch[][] = found.groups.map(() => []);
    const broken = await inside(countMatches(found.matches.filter((m) => m.stage !== 'knockout'), 'points table', (m, one) => {
      const group = (m.groupNo ?? 1) - 1;
      standings(found.groups[group], found.tournament, [one]); // refuses a wrong team, winner or innings while the match is known
      done[group].push(one);
    }));
    return broken ? { broken } : { groups: found.groups.map((ids, i) => standings(ids, found.tournament, done[i])), finished: done.flat().length };
  });
}
