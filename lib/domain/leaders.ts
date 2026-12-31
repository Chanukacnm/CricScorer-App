// The best players of a tournament. Pure.
import { calc, ovs, pl, rate, type State } from './engine';

/** One batter in one innings. `r` runs, `b` balls, `f` fours, `s` sixes. */
export interface BatFigures { id: string; team: string; r: number; b: number; f: number; s: number; out: boolean }
/** One bowler in one innings. `w` wickets, `r` runs given, `bl` legal balls, `m` maidens. */
export interface BowlFigures { id: string; team: string; w: number; r: number; bl: number; m: number }
/** One fielder in one innings. `c` catches, `ro` run outs, `st` stumpings. */
export interface FieldFigures { id: string; team: string; c: number; ro: number; st: number }
export interface PlayerFigures { bat: BatFigures[]; bowl: BowlFigures[]; field: FieldFigures[] }

/** What a ball with a wicket counts for its fielder. Caught and bowled is a catch of the bowler. */
const FIELD = { caught: 'c', caught_and_bowled: 'c', run_out: 'ro', stumped: 'st' } as const;

/** What the lists and the career need from the balls of a match: the same figures as on its scorecard. A super over does not count. */
export function playerFigures(s: State): PlayerFigures {
  const all: PlayerFigures = { bat: [], bowl: [], field: [] };
  s.inn.forEach((inn, k) => {
    if (inn.so) return;
    if (!inn.ev.length && !inn.marks.some((x) => x.k !== 'pen')) return; // only the openers were chosen
    const { B, W } = calc(s, k), { teams } = s.cfg;
    for (const x of B) if (x.in) all.bat.push({ id: x.id, team: teams[inn.bat].id, r: x.r, b: x.b, f: x.f, s: x.s, out: x.out !== null });
    for (const x of W) if (x.bl || x.r) all.bowl.push({ id: x.id, team: teams[inn.bowl].id, w: x.w, r: x.r, bl: x.bl, m: x.m });
    const field = new Map<number, FieldFigures>();
    for (const { w, bw } of inn.ev) {
      if (!w || !(w.t in FIELD)) continue;
      const who = w.t === 'caught_and_bowled' ? bw : w.fielder;
      if (who === null) continue; // not recorded: nobody gets it
      const x = field.get(who) ?? { id: teams[inn.bowl].xi[who].id, team: teams[inn.bowl].id, c: 0, ro: 0, st: 0 };
      x[FIELD[w.t as keyof typeof FIELD]]++;
      field.set(who, x);
    }
    all.field.push(...field.values());
  });
  return all;
}

/** All figures of one player. `high` and `best` are the best innings with the bat and with the ball. */
interface Line {
  id: string; teams: string[]; runs: number; faced: number; sixes: number; wickets: number; given: number; bowled: number;
  high: BatFigures | null; best: BowlFigures | null;
}
/** Bigger is better, compared from left to right. Null: not in the list. */
type Key = number[] | null;
export const highKey = (x: BatFigures) => [x.r, x.out ? 0 : 1, -x.b];
export const bestKey = (x: BowlFigures) => [x.w, -x.r, -x.bl];
/** Below 0 when x is better. */
export const compare = (x: Key, y: Key): number => {
  if (!x || !y) return x ? -1 : y ? 1 : 0;
  const i = x.findIndex((n, k) => n !== y[k]);
  return i < 0 ? 0 : y[i] - x[i];
};

export const MIN_BALLS = 30, MIN_BOWLED = 36, TOP = 5;

/** The lists in the order of the page. `none`: the text when nobody is in the list. */
export const LEADER_LISTS = {
  runs: { title: 'Most runs', none: 'Nobody has scored a run yet.', key: (x: Line): Key => (x.runs > 0 ? [x.runs, -x.faced] : null), text: (x: Line) => `${x.runs} (${pl(x.faced, 'ball')})` },
  wickets: { title: 'Most wickets', none: 'Nobody has taken a wicket yet.', key: (x: Line): Key => (x.wickets > 0 ? [x.wickets, -x.given] : null), text: (x: Line) => `${x.wickets} (${pl(x.given, 'run')})` },
  high: { title: 'Highest score', none: 'Nobody has scored a run yet.', key: ({ high }: Line): Key => (high && high.r > 0 ? highKey(high) : null), text: ({ high }: Line) => `${high!.r}${high!.out ? '' : '*'} (${pl(high!.b, 'ball')})` },
  best: { title: 'Best bowling', none: 'Nobody has taken a wicket yet.', key: ({ best }: Line): Key => (best && best.w > 0 ? bestKey(best) : null), text: ({ best }: Line) => `${best!.w}/${best!.r} (${ovs(best!.bl)} ov)` },
  sixes: { title: 'Most sixes', none: 'Nobody has hit a six yet.', key: (x: Line): Key => (x.sixes > 0 ? [x.sixes, -x.faced] : null), text: (x: Line) => `${x.sixes} (${pl(x.faced, 'ball')})` },
  strike: { title: 'Best strike rate', none: `Nobody has faced ${MIN_BALLS} balls yet.`, key: (x: Line): Key => (x.faced >= MIN_BALLS ? [x.runs / x.faced, x.runs] : null), text: (x: Line) => `${((x.runs * 100) / x.faced).toFixed(1)} (${x.runs} off ${x.faced})` },
  economy: { title: 'Best economy', none: `Nobody has bowled ${MIN_BOWLED / 6} overs yet.`, key: (x: Line): Key => (x.bowled >= MIN_BOWLED ? [-x.given / x.bowled, x.wickets] : null), text: (x: Line) => `${rate(x.given, x.bowled)} (${pl(x.given, 'run')}, ${ovs(x.bowled)} ov)` },
};
export type LeaderList = keyof typeof LEADER_LISTS;

/** `place` is shared by players who are equal. */
export interface Leader { id: string; teams: string[]; place: number; text: string }
/** `more`: how many players after the last row are equal to it. */
export interface Top { rows: Leader[]; more: number }

function addUp(matches: PlayerFigures[]): Line[] {
  const lines = new Map<string, Line>();
  const of = ({ id, team }: { id: string; team: string }) => {
    const x = lines.get(id) ?? { id, teams: [], runs: 0, faced: 0, sixes: 0, wickets: 0, given: 0, bowled: 0, high: null, best: null };
    if (!x.teams.includes(team)) x.teams.push(team);
    lines.set(id, x);
    return x;
  };
  for (const m of matches) {
    for (const f of m.bat) {
      const x = of(f);
      x.runs += f.r; x.faced += f.b; x.sixes += f.s;
      if (!x.high || compare(highKey(f), highKey(x.high)) < 0) x.high = f;
    }
    for (const f of m.bowl) {
      const x = of(f);
      x.wickets += f.w; x.given += f.r; x.bowled += f.bl;
      if (!x.best || compare(bestKey(f), bestKey(x.best)) < 0) x.best = f;
    }
  }
  return [...lines.values()];
}

/** The best players of each list. `nameOf` gives the order of players who are equal. */
export function leaders(matches: PlayerFigures[], nameOf: (id: string) => string): Record<LeaderList, Top> {
  const lines = addUp(matches).sort((x, y) => nameOf(x.id).localeCompare(nameOf(y.id)) || (x.id < y.id ? -1 : 1));
  const top = ({ key, text }: (typeof LEADER_LISTS)[LeaderList]): Top => {
    const all = lines.map((x) => ({ x, key: key(x) })).filter((a) => a.key).sort((a, b) => compare(a.key, b.key));
    const place = (i: number) => all.findIndex((a) => compare(a.key, all[i].key) === 0) + 1;
    const rows = all.slice(0, TOP).map(({ x }, i) => ({ id: x.id, teams: x.teams, place: place(i), text: text(x) }));
    return { rows, more: all.slice(TOP).filter((a) => compare(a.key, all[TOP - 1].key) === 0).length };
  };
  return Object.fromEntries(Object.entries(LEADER_LISTS).map(([k, list]) => [k, top(list)])) as Record<LeaderList, Top>;
}
