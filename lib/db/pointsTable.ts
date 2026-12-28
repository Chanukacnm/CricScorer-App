// The points table of a tournament, worked out from its finished matches each time.
import Dexie from 'dexie';
import { MatchDataError } from '../domain/engine';
import { inningsScores, standings, type FinishedMatch, type Standing } from '../domain/standings';
import type { Match, MatchResult } from '../domain/types';
import { FIGURES_VERSION, figuresKey, readEvents, readState, type Figures } from './matchStore';
import { listMatches } from './repo';
import { getDb } from './schema';
import { loadTournament } from './tournaments';

/** `broken` is a finished match that cannot be counted. Then there is no table: it would be wrong. */
export type PointsTable = { rows: Standing[]; finished: number } | { broken: Match };

/** Not the text: it has the team names, which can change after the match. */
const sameResult = (a: MatchResult | null, b: MatchResult) =>
  a?.kind === b.kind && ('winner' in a ? a.winner : null) === ('winner' in b ? b.winner : null);

async function finishedMatch(match: Match): Promise<FinishedMatch> {
  const { teamA, teamB, result } = match;
  if (!result) throw new MatchDataError(match.id, null, 'is finished but has no result');
  if (result.kind !== 'win' && result.kind !== 'tie') return { teamA, teamB, result, innings: [] };
  // Any later change of the match, such as Undo, gives it a new rev. Then its balls are replayed.
  const saved = (await getDb().meta.get(figuresKey(match.id)))?.value as Figures | undefined;
  if (saved?.v === FIGURES_VERSION && saved.rev === match.rev && sameResult(saved.result, result)) return { teamA, teamB, result, innings: saved.innings };
  const s = await readState(match, await readEvents(match.id));
  if (!sameResult(s.result, result)) throw new MatchDataError(match.id, null, 'the stored result is not the result of its balls');
  return { teamA, teamB, result, innings: inningsScores(s) };
}

/** Null when the tournament does not exist or was archived. */
export async function loadPointsTable(tournamentId: string): Promise<PointsTable | null> {
  const db = getDb();
  return db.transaction('r', [db.tournaments, db.tournamentTeams, db.teams, db.players, db.matches, db.matchEvents, db.meta], async () => {
    const found = await loadTournament(tournamentId);
    if (!found) return null;
    const teamIds = found.teams.map((t) => t.id), done: FinishedMatch[] = [];
    for (const m of await listMatches({ tournamentId })) {
      if (m.status === 'scheduled' || m.status === 'live') continue;
      try {
        const one = await finishedMatch(m);
        standings(teamIds, found.tournament, [one]); // refuses a wrong team, winner or innings while the match is known
        done.push(one);
      } catch (e) {
        if (e instanceof Dexie.DexieError) throw e; // the database failed, not this match
        console.error('CricScorer: this match cannot be counted in the points table', m.id, e);
        return { broken: m };
      }
    }
    return { rows: standings(teamIds, found.tournament, done), finished: done.length };
  });
}
