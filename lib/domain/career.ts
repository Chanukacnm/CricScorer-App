// The career record of one player. Pure.
import { ovs } from './engine';
import { bestKey, compare, highKey, type BatFigures, type BowlFigures, type PlayerFigures } from './leaders';
import type { BallType } from './types';

/** `rows` are label and text, ready for the page. Empty when there is nothing to show: then `none` is the text. */
export interface CareerPart { title: string; none?: string; rows: [string, string][] }
export interface Career { matches: number; parts: CareerPart[] }

/** "–" when there is nothing to divide by: 0 would be a wrong number. */
const per = (n: number, by: number, digits = 2) => (by > 0 ? (n / by).toFixed(digits) : '–');
const sum = <T>(all: T[], of: (x: T) => number) => all.reduce((n, x) => n + of(x), 0);
const count = <T>(all: T[], is: (x: T) => boolean) => String(all.filter(is).length);
/** All ways to be the best are in the key, so the first of equal ones is as good. */
const top = <T>(all: T[], key: (x: T) => number[]) => all.reduce((a, b) => (compare(key(b), key(a)) < 0 ? b : a));

function batting(all: BatFigures[]): [string, string][] {
  if (all.length === 0) return [];
  const runs = sum(all, (x) => x.r), balls = sum(all, (x) => x.b), outs = sum(all, (x) => Number(x.out)), high = top(all, highKey);
  return [
    ['Innings', String(all.length)], ['Not outs', String(all.length - outs)], ['Runs', String(runs)], ['Balls', String(balls)],
    ['Highest', `${high.r}${high.out ? '' : '*'}`], ['Average', per(runs, outs)], ['Strike rate', per(runs * 100, balls, 1)],
    ['50s', count(all, (x) => x.r >= 50 && x.r < 100)], ['100s', count(all, (x) => x.r >= 100)],
    ['4s', String(sum(all, (x) => x.f))], ['6s', String(sum(all, (x) => x.s))], ['Ducks', count(all, (x) => x.r === 0 && x.out)],
  ];
}

function bowling(all: BowlFigures[]): [string, string][] {
  if (all.length === 0) return [];
  const balls = sum(all, (x) => x.bl), runs = sum(all, (x) => x.r), wickets = sum(all, (x) => x.w), best = top(all, bestKey);
  return [
    ['Overs', ovs(balls)], ['Maidens', String(sum(all, (x) => x.m))], ['Runs', String(runs)], ['Wickets', String(wickets)],
    ['Best', `${best.w}/${best.r}`], ['Average', per(runs, wickets)], ['Economy', per(runs * 6, balls)], ['Strike rate', per(balls, wickets, 1)],
    ['3-wkt hauls', count(all, (x) => x.w >= 3 && x.w < 5)], ['5-wkt hauls', count(all, (x) => x.w >= 5)],
  ];
}

/** A finished match of a player. `at` is the time of its first ball, `team` the team the player played for in it. */
export interface CareerMatch extends PlayerFigures { id: string; at: string; team: string; against: string; tournamentId: string | null; ballType: BallType }

/** The filter of the page: "all", or one key of filterKeys(). */
export const filterKeys = (m: CareerMatch) => [...(m.tournamentId ? [`tournament:${m.tournamentId}`] : []), `team:${m.team}`, `ball:${m.ballType}`];
export const filterMatches = (matches: CareerMatch[], filter: string) => (filter === 'all' ? matches : matches.filter((m) => filterKeys(m).includes(filter)));

/** One match in the list of the last innings. Null: did not bat, or did not bowl. */
export interface LastInnings { id: string; at: string; against: string; bat: string | null; bowl: string | null }

/** The last 10 matches in which the player batted or bowled, newest first. */
export function lastInnings(playerId: string, matches: CareerMatch[]): LastInnings[] {
  const text = <T extends { id: string }>(all: T[], show: (x: T) => string) => all.filter((x) => x.id === playerId).map(show).join(', ') || null;
  return matches
    .map(({ id, at, against, bat, bowl }) => ({
      id, at, against,
      bat: text(bat, (x) => `${x.r}${x.out ? '' : '*'} (${x.b})`),
      bowl: text(bowl, (x) => `${x.w}/${x.r} (${ovs(x.bl)} ov)`),
    }))
    .filter((x) => x.bat || x.bowl)
    .sort((x, y) => Date.parse(y.at) - Date.parse(x.at))
    .slice(0, 10);
}

/** `matches` are the finished matches with the player in the playing XI. */
export function career(playerId: string, matches: PlayerFigures[]): Career {
  const mine = <T extends { id: string }>(of: (m: PlayerFigures) => T[]) => matches.flatMap(of).filter((x) => x.id === playerId);
  const field = mine((m) => m.field);
  return {
    matches: matches.length,
    parts: [
      { title: 'Batting', none: 'Has not batted yet.', rows: batting(mine((m) => m.bat)) },
      { title: 'Bowling', none: 'Has not bowled yet.', rows: bowling(mine((m) => m.bowl)) },
      {
        title: 'Fielding',
        rows: [['Catches', String(sum(field, (x) => x.c))], ['Run outs', String(sum(field, (x) => x.ro))], ['Stumpings', String(sum(field, (x) => x.st))]],
      },
    ],
  };
}
