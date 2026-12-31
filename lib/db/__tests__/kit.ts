// Helpers for the tournament tests: a tournament with two players in each team, and matches scored ball by ball.
import { expect } from 'vitest';
import { bringIn, playBall, setBowler, startSuperOver, undoEvents, type BallInput } from '../../domain/actions';
import type { State } from '../../domain/engine';
import type { EventDraft, Match, TournamentFormat } from '../../domain/types';
import { loadMatch, saveAction, saveSetup, toRows, type MatchSetup } from '../matchStore';
import { create, get, listMatches } from '../repo';
import { saveTournament } from '../tournaments';

/** A tournament of 1 over. The players of a team are "<team> One" and "<team> Two". */
export async function newCup(format: TournamentFormat, names: string[], groups: { groups?: number; qualifyPerGroup?: number } = {}) {
  const teams: string[] = [], players = new Map<string, string[]>();
  for (const name of names) {
    const { id } = await create('teams', { name, shortName: 'TM', colour: '#112233', logoPath: null });
    const xi: string[] = [];
    for (const n of ['One', 'Two']) xi.push((await create('players', { fullName: `${name} ${n}`, shortName: null, role: 'batter', batHand: 'right', bowlStyle: 'none', jersey: null, photoPath: null })).id);
    teams.push(id);
    players.set(id, xi);
  }
  const cup = await saveTournament(null, { name: 'Cup', format, startsOn: '2027-01-10', endsOn: null, ballType: 'tennis', overs: 1, pointsWin: 3, pointsTie: 1, pointsNr: 1, ...groups }, teams);
  return { cup, teams, players };
}
export type Cup = Awaited<ReturnType<typeof newCup>>;

export async function act(id: string, make: (s: State) => EventDraft[]) {
  const s = (await loadMatch(id))!;
  await saveAction(id, s.version, { add: toRows(id, s.events, make(s.m)) });
}
export const run = (runs: number, wicket = false) => (s: State) => {
  const inn = s.inn.at(-1)!;
  const ball: BallInput = { runs, extra: 'none', boundary: runs === 4 || runs === 6 };
  if (wicket) ball.wicket = { type: 'bowled', playerOut: s.cfg.teams[inn.bat].xi[inn.st!].id };
  return playBall(s, ball);
};
export async function undo(id: string) {
  const s = (await loadMatch(id))!;
  await saveAction(id, s.version, { undo: undoEvents(s.events)[0].id });
}

/** Super over after a tie: the side that bats first makes 1 run and loses its wicket; the other side makes `made`. */
export async function superOver(id: string, made: 0 | 1 | 6) {
  await act(id, startSuperOver);
  for (const runs of [1, made]) {
    const { bat, bowl } = (await loadMatch(id))!.m.inn.at(-1)!;
    for (const i of [0, 1]) await act(id, (s) => bringIn(s, s.cfg.teams[bat].xi[i].id));
    await act(id, (s) => setBowler(s, s.cfg.teams[bowl].xi[1].id));
    await act(id, run(runs));
    if (runs !== 6) await act(id, run(0, true));
  }
}

export const matchOf = async (cup: string, x: string, y: string) =>
  (await listMatches({ tournamentId: cup })).find((m) => [m.teamA, m.teamB].every((t) => t === x || t === y))!;

/** The setup of a match as it is stored. */
export const setupOf = ({ teamA, teamB, overs, ballType, ground, startsAt, tossWinner, tossDecision, xiA, xiB, captainA, captainB, keeperA, keeperB }: Match): MatchSetup =>
  ({ teamA, teamB, overs, ballType, ground, startsAt, tossWinner, tossDecision, xiA, xiB, captainA, captainB, keeperA, keeperB });

/** Sets up and starts the match of two teams. `first` bats. */
export async function start({ cup, players }: Cup, first: string, second: string) {
  const { id, teamA, teamB, ground, startsAt } = await matchOf(cup, first, second), [xiA, xiB] = [players.get(teamA)!, players.get(teamB)!];
  await saveSetup(id, {
    teamA, teamB, xiA, xiB, overs: 1, ballType: 'tennis', ground, startsAt, tossWinner: first, tossDecision: 'bat',
    captainA: xiA[0], captainB: xiB[0], keeperA: xiA[0], keeperB: xiB[0],
  }, 'live');
  return id;
}

/** Plays the match. `first` is all out for 6 after 2 balls; `second` makes 7 in 2 balls, or is all out for `made` runs. */
export async function play(cup: Cup, first: string, second: string, made: 7 | 6 | 4 = 7) {
  const id = await start(cup, first, second), [bat1, bat2] = [cup.players.get(first)!, cup.players.get(second)!];
  for (const [balls, bat] of [[[run(6), run(0, true)], bat1], [made === 7 ? [run(6), run(1)] : [run(made), run(0, true)], bat2]] as const) {
    const n = (await loadMatch(id))!.m.inn.length;
    await act(id, () => [
      { innings: n, kind: 'batter_in', payload: { player: bat[0], end: 'striker' } },
      { innings: n, kind: 'batter_in', payload: { player: bat[1], end: 'non_striker' } },
    ]);
    await act(id, (s) => setBowler(s, s.cfg.teams[s.inn.at(-1)!.bowl].xi[0].id));
    for (const b of balls) await act(id, b);
  }
  expect(await get('matches', id)).toMatchObject({ status: 'completed', result: made === 6 ? { kind: 'tie' } : { kind: 'win', winner: made === 7 ? second : first } });
  return id;
}
