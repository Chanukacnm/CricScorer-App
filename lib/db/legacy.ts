// One-time move of the old single-match save (localStorage 'cricscorer.v1')
// into IndexedDB, plus the reverse mapper that rebuilds the old index-based
// scoring Match from DB records (used until T10 moves the engine to ids).
//
// SR-17: the legacy value is checked with a strict zod schema for the OLD
// format, and every new row is checked by repo.ts with the shared schemas in
// lib/domain/schemas.ts. Anything malformed throws LegacyMigrationError; no
// score value is ever defaulted. All rows are written in ONE Dexie
// transaction, and the key is renamed only after that transaction commits.

import Dexie from 'dexie';
import { z } from 'zod';
import {
  calc,
  other,
  TYPES,
  type Ball,
  type Extra,
  type Innings,
  type Match as LegacyMatch,
  type TeamKey,
  type WicketType,
} from '../domain/scoring';
import type { BallPayload, Dismissal, Match, MatchEvent, MatchResult, Player, Team } from '../domain/types';
import { addToSquad, appendEvent, create, get, listActive, listEvents, listSquad, RecordNotFoundError, undoLastEvent, update, type NewEvent } from './repo';
import { getDb } from './schema';

export const LEGACY_KEY = 'cricscorer.v1';
export const MIGRATED_KEY = 'cricscorer.v1.migrated';
/** meta row written in the same transaction as the data, so a failed rename never imports twice. */
const META_KEY = 'legacyMigration.cricscorer.v1';

export class LegacyMigrationError extends Error {
  /** The old match, when it could be read but not moved, so the UI can still show its scorecard. */
  readonly match: LegacyMatch | null;
  constructor(message: string, options?: { cause?: unknown; match?: LegacyMatch }) {
    super(message, options);
    this.name = 'LegacyMigrationError';
    this.match = options?.match ?? null;
  }
}

/** The stored match changed (another tab scored) after this screen last read it. */
export class StaleMatchError extends Error {
  constructor() {
    super('This match was also scored in another tab or window. The latest score is shown now.');
    this.name = 'StaleMatchError';
  }
}

export type LegacyStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

// ---- legacy format schema -------------------------------------------------

const KEYS = ['A', 'B'] as const;
const EXTRAS = ['wd', 'nb', 'b', 'lb'] as const;
const idx = z.int().min(0);

// Names may be longer or shorter here than the shared schemas allow: the old form had
// no limits. Such a match is not moved, but it is readable, so it can still be shown.
const legacyTeam = z.strictObject({
  name: z.string().trim().min(1).max(500),
  pl: z
    .array(z.string().trim().min(1).max(500))
    .min(2)
    .refine((a) => new Set(a).size === a.length, 'Player names must be different within a team'),
});

const legacyBall = z.strictObject({
  r: z.int().min(0).max(7),
  x: z.enum(EXTRAS).nullable(),
  w: z.strictObject({ t: z.enum(TYPES as [WicketType, ...WicketType[]]), who: idx }).nullable(),
  st: idx,
  ns: idx,
  bw: idx,
});

const legacyInnings = z.strictObject({
  bat: z.enum(KEYS),
  bowl: z.enum(KEYS),
  ev: z.array(legacyBall),
  st: idx.nullable(),
  ns: idx.nullable(),
  bw: idx.nullable(),
  closed: z.boolean(),
});

const legacyMatchSchema = z
  .strictObject({
    cfg: z.strictObject({
      teams: z.strictObject({ A: legacyTeam, B: legacyTeam }),
      overs: z.int().min(1).max(50),
      first: z.enum(KEYS),
    }),
    inn: z.array(legacyInnings).min(1).max(2),
    result: z.string().trim().min(1).max(140).nullable(),
    sample: z.boolean(),
  })
  .superRefine((m, ctx) => {
    const issue = (message: string, path: (string | number)[]) => ctx.addIssue({ code: 'custom', message, path });
    m.inn.forEach((inn, k) => {
      const bat = k === 0 ? m.cfg.first : other(m.cfg.first);
      if (inn.bat !== bat || inn.bowl !== other(bat)) issue('Innings batting order does not match the match setup', ['inn', k]);
      const nBat = m.cfg.teams[inn.bat].pl.length, nBowl = m.cfg.teams[inn.bowl].pl.length;
      const batIdx = (v: number | null, path: (string | number)[]) => {
        if (v !== null && v >= nBat) issue('Batter index is outside the team list', path);
      };
      inn.ev.forEach((e, i) => {
        const p = ['inn', k, 'ev', i];
        batIdx(e.st, [...p, 'st']);
        batIdx(e.ns, [...p, 'ns']);
        if (e.st === e.ns) issue('Striker and non-striker are the same player', p);
        if (e.bw >= nBowl) issue('Bowler index is outside the team list', [...p, 'bw']);
        if (e.w && e.w.who !== e.st && e.w.who !== e.ns) issue('Out batter is not at the crease', [...p, 'w', 'who']);
      });
      batIdx(inn.st, ['inn', k, 'st']);
      batIdx(inn.ns, ['inn', k, 'ns']);
      if (inn.st !== null && inn.st === inn.ns) issue('Striker and non-striker are the same player', ['inn', k]);
      if (inn.bw !== null && inn.bw >= nBowl) issue('Bowler index is outside the team list', ['inn', k, 'bw']);
    });
    // The old engine closes innings 1 only when it opens innings 2, and sets
    // the result only when innings 2 closes.
    if (m.inn[0].closed !== (m.inn.length === 2)) issue('Innings 1 closed flag does not match the innings list', ['inn', 0, 'closed']);
    const lastClosed = m.inn.length === 2 && m.inn[1].closed;
    if (lastClosed !== (m.result !== null)) issue('Result does not match the innings state', ['result']);
  });

const legacyUiSchema = z.object({ m: legacyMatchSchema });

// ---- conversion helpers ---------------------------------------------------

/** Initials of the words, A-Z only, 2-4 chars. Short names pad with the next letters of the name, then 'X'. */
export function deriveShortName(name: string): string {
  const words = name
    .normalize('NFD')
    .toUpperCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Z]/g, ''))
    .filter(Boolean);
  let s = words.map((w) => w[0]).join('');
  const rest = words.join('').slice(1);
  for (let i = 0; s.length < 2 && i < rest.length; i++) s += rest[i];
  return s.padEnd(2, 'X').slice(0, 4);
}

const TO_DISMISSAL: Record<WicketType, Dismissal> = {
  Bowled: 'bowled',
  Caught: 'caught',
  LBW: 'lbw',
  'Run out': 'run_out',
  Stumped: 'stumped',
  'Hit wicket': 'hit_wicket',
};
// caught_and_bowled has no old-engine name; the old engine shows it as Caught.
const FROM_DISMISSAL: Record<Dismissal, WicketType> = {
  bowled: 'Bowled',
  caught: 'Caught',
  caught_and_bowled: 'Caught',
  lbw: 'LBW',
  run_out: 'Run out',
  stumped: 'Stumped',
  hit_wicket: 'Hit wicket',
};

interface Crease { st: number | null; ns: number | null; bw: number | null }

/** The old addBall rules for who is on strike and who bowls after a ball. */
function afterBall(c: Crease, e: Ball, legalSoFar: number): Crease {
  let { st, ns } = c;
  let bw = c.bw;
  if (e.r % 2) [st, ns] = [ns, st];
  if (e.w) {
    if (st === e.w.who) st = null;
    else ns = null;
  }
  if (e.x !== 'wd' && e.x !== 'nb' && legalSoFar % 6 === 0) {
    [st, ns] = [ns, st];
    bw = null;
  }
  return { st, ns, bw };
}

const isLegal = (e: Ball) => e.x !== 'wd' && e.x !== 'nb';

/** A legacy event with player indexes; ids are filled in after the players are created. */
type PlanEvent =
  | { innings: number; kind: 'ball'; e: Ball; bat: TeamKey }
  | { innings: number; kind: 'batter_in'; player: number; end: 'striker' | 'non_striker'; bat: TeamKey }
  | { innings: number; kind: 'bowler_change'; bowler: number; bat: TeamKey }
  | { innings: number; kind: 'swap' };

/**
 * Turns the old innings into events. Before each ball (and at the end of an
 * open innings) the crease is compared with what the old rules give; any
 * difference (a new batter, a manual swap, a new bowler) becomes an event, so
 * the rebuilt match has the same batters and bowler at every point.
 * A bowler set back to "none" with Change bowler has no event kind and is not kept.
 */
function planEvents(m: LegacyMatch): PlanEvent[] {
  const out: PlanEvent[] = [];
  m.inn.forEach((inn, k) => {
    const innings = k + 1, bat = inn.bat;
    let c: Crease = { st: null, ns: null, bw: null }, legal = 0;
    const sync = (want: Crease) => {
      if (want.st !== null && want.ns !== null && want.st === c.ns && want.ns === c.st) {
        out.push({ innings, kind: 'swap' });
        c = { ...c, st: c.ns, ns: c.st };
      }
      if (want.st !== null && want.st !== c.st) out.push({ innings, kind: 'batter_in', player: want.st, end: 'striker', bat });
      if (want.ns !== null && want.ns !== c.ns) out.push({ innings, kind: 'batter_in', player: want.ns, end: 'non_striker', bat });
      if (want.bw !== null && want.bw !== c.bw) out.push({ innings, kind: 'bowler_change', bowler: want.bw, bat });
      c = { st: want.st ?? c.st, ns: want.ns ?? c.ns, bw: want.bw ?? c.bw };
    };
    for (const e of inn.ev) {
      sync({ st: e.st, ns: e.ns, bw: e.bw });
      out.push({ innings, kind: 'ball', e, bat });
      if (isLegal(e)) legal++;
      c = afterBall(c, e, legal);
    }
    if (!inn.closed) sync({ st: inn.st, ns: inn.ns, bw: inn.bw });
  });
  return out;
}

/** The events that M1 stores for an old-engine match. `ids` are the playing XI ids of each side. */
export const legacyEvents = (m: LegacyMatch, ids: Record<TeamKey, string[]>): NewEvent[] => planEvents(m).map((p) => toEvent(p, ids));

// ---- migrateLegacy --------------------------------------------------------

// Descriptive fields the old save never had, filled with fixed values (none
// of them is score data): team colour, player role 'batter', bat hand
// 'right', bowl style 'none', match ball type 'other'. Toss, ground, start
// time, captain and keeper stay null because the schema allows it.
const TEAM_COLOUR: Record<TeamKey, string> = { A: '#1e88e5', B: '#e53935' };

function parseLegacy(raw: string): LegacyMatch {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (err) {
    throw new LegacyMigrationError('Your saved match from the old version could not be read (it is not valid data). It was kept unchanged.', { cause: err });
  }
  const parsed = legacyUiSchema.safeParse(json);
  if (!parsed.success) {
    const detail = parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.') || '(value)'}: ${i.message}`).join('; ');
    throw new LegacyMigrationError(`Your saved match from the old version has an unexpected format and was not moved. It was kept unchanged. (${detail})`, { cause: parsed.error });
  }
  return parsed.data.m;
}

function resultOf(m: LegacyMatch, teamId: Record<TeamKey, string>): MatchResult | null {
  if (m.result === null) return null;
  const a = calc(m, 0).tot, b = calc(m, 1).tot;
  if (a === b) return { kind: 'tie', text: m.result };
  return { kind: 'win', winner: teamId[b > a ? m.inn[1].bat : m.inn[0].bat], text: m.result };
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Writes one legacy-format match (teams, players, squads, match, events).
 * Call it inside a Dexie transaction that covers all those tables.
 * An active team with the same name is the same team, so it is reused, and so
 * are the players already in its squad; only missing players are added.
 * The toss is not known here, so it stays null; the opening batter_in events
 * say who bats first.
 */
async function insertLegacy(m: LegacyMatch, plan: PlanEvent[]): Promise<Match> {
  if (sameName(m.cfg.teams.A.name, m.cfg.teams.B.name)) throw new Error('The two teams must have different names.');
  if (!plan.some((p) => p.innings === 1 && p.kind === 'batter_in')) throw new Error('The match has no opening batters.');
  const teamId = {} as Record<TeamKey, string>;
  const playerIds = {} as Record<TeamKey, string[]>;
  for (const key of KEYS) {
    const t = m.cfg.teams[key];
    const known = (await listActive('teams')).find((x) => sameName(x.name, t.name));
    const team = known ?? await create('teams', { name: t.name, shortName: deriveShortName(t.name), colour: TEAM_COLOUR[key], logoPath: null });
    teamId[key] = team.id;
    playerIds[key] = [];
    const squad = known ? (await listSquad(team.id)).map((e) => e.player) : [];
    for (const name of t.pl) {
      // A player can be in both squads, but not on both sides of one match: then it is another person with that name.
      const p = squad.find((x) => x.fullName === name && !playerIds.A.includes(x.id)) ?? await create('players', { fullName: name, shortName: null, role: 'batter', batHand: 'right', bowlStyle: 'none', jersey: null, photoPath: null });
      await addToSquad(team.id, p.id);
      playerIds[key].push(p.id);
    }
  }
  const match = await create('matches', {
    tournamentId: null, stage: null, round: null, groupNo: null, bracketSlot: null,
    teamA: teamId.A, teamB: teamId.B, overs: m.cfg.overs, ballType: 'other',
    ground: null, startsAt: null,
    tossWinner: null, tossDecision: null,
    xiA: playerIds.A, xiB: playerIds.B,
    captainA: null, captainB: null, keeperA: null, keeperB: null,
    status: m.result === null ? 'live' : 'completed',
    result: resultOf(m, teamId),
    shareId: null, shareEnabled: false,
  });
  for (const p of plan) await appendEvent(match.id, toEvent(p, playerIds));
  return match;
}

/**
 * Moves the old saved match into IndexedDB. Returns the new match id, or null
 * when there is nothing to move. Throws LegacyMigrationError on any failure;
 * the old key is then left untouched and nothing is written.
 */
export async function migrateLegacy(storage: LegacyStorage = localStorage): Promise<string | null> {
  const raw = storage.getItem(LEGACY_KEY);
  if (raw === null) return null;
  const db = getDb();

  const m = parseLegacy(raw);
  // Only the match counts: the old app also saved the open tab and the form text here.
  const content = JSON.stringify(m);
  const movedAs = (row: { value: unknown } | undefined) => {
    const v = row?.value as { matchId: string; content: string } | undefined;
    return v?.content === content ? v.matchId : null;
  };
  // The same match was written before but the rename failed: only finish the rename.
  // A different match (an old tab kept scoring) is new data and is moved too.
  const before = movedAs(await db.meta.get(META_KEY));
  if (before) {
    rename(storage, raw);
    return before;
  }

  const plan = planEvents(m);
  let matchId: string;
  try {
    matchId = await db.transaction(
      'rw',
      [db.teams, db.players, db.squadMembers, db.matches, db.matchEvents, db.outbox, db.meta],
      async () => {
        // Checked again inside the transaction, so two tabs cannot both move it.
        const other = movedAs(await db.meta.get(META_KEY));
        if (other) return other;
        const match = await insertLegacy(m, plan);
        await db.meta.put({ key: META_KEY, value: { matchId: match.id, content, at: new Date().toISOString() } });
        return match.id;
      },
    );
  } catch (err) {
    throw new LegacyMigrationError(`Your saved match from the old version could not be moved, so it was kept unchanged. (${err instanceof Error ? err.message : String(err)})`, { cause: err, match: m });
  }
  rename(storage, raw);
  return matchId;
}

function toEvent(p: PlanEvent, ids: Record<TeamKey, string[]>): NewEvent {
  if (p.kind === 'swap') return { innings: p.innings, kind: 'swap', payload: {} };
  const bat = ids[p.bat], bowl = ids[other(p.bat)];
  if (p.kind === 'batter_in') return { innings: p.innings, kind: 'batter_in', payload: { player: bat[p.player], end: p.end } };
  if (p.kind === 'bowler_change') return { innings: p.innings, kind: 'bowler_change', payload: { bowler: bowl[p.bowler] } };
  const e = p.e;
  const payload: BallPayload = {
    runs: e.r,
    extra: e.x ?? 'none',
    // Derived with the old engine's rule (4 or 6 off the bat counts as a boundary), not guessed.
    boundary: (e.x === null || e.x === 'nb') && (e.r === 4 || e.r === 6),
    striker: bat[e.st],
    nonStriker: bat[e.ns],
    bowler: bowl[e.bw],
  };
  if (e.w) payload.wicket = { type: TO_DISMISSAL[e.w.t], playerOut: bat[e.w.who] };
  return { innings: p.innings, kind: 'ball', payload };
}

function rename(storage: LegacyStorage, raw: string) {
  try {
    storage.setItem(MIGRATED_KEY, raw);
    storage.removeItem(LEGACY_KEY);
  } catch (err) {
    throw new LegacyMigrationError('Your old match was moved, but the old saved copy could not be renamed. It will be renamed on the next load.', { cause: err });
  }
}

// ---- toLegacyMatch --------------------------------------------------------

/**
 * Rebuilds the old index-based scoring Match from DB records, so calc() and
 * the existing views can show a DB match. Pure. Throws when the records cannot
 * be shown by the old engine (unknown ids, event kinds it has no rule for).
 */
export function toLegacyMatch(match: Match, events: MatchEvent[], teams: Team[], players: Player[]): LegacyMatch {
  const teamOf = (id: string) => {
    const t = teams.find((x) => x.id === id);
    if (!t) throw new Error(`Match ${match.id}: team ${id} not found`);
    return t;
  };
  const nameOf = (id: string) => {
    const p = players.find((x) => x.id === id);
    if (!p) throw new Error(`Match ${match.id}: player ${id} not found`);
    return p.fullName;
  };
  const xi: Record<TeamKey, string[]> = { A: match.xiA, B: match.xiB };
  const indexIn = (key: TeamKey, id: string) => {
    const i = xi[key].indexOf(id);
    if (i < 0) throw new Error(`Match ${match.id}: player ${id} is not in the playing list of team ${key}`);
    return i;
  };
  const sideOf = (id: string): TeamKey => {
    if (match.xiA.includes(id)) return 'A';
    if (match.xiB.includes(id)) return 'B';
    throw new Error(`Match ${match.id}: player ${id} is in neither playing list`);
  };

  const live = events.filter((e) => e.deletedAt === null && e.matchId === match.id).sort((a, b) => a.seq - b.seq);

  // Batting first: the team of the first innings-1 batter, else the toss.
  const opener = live.find((e) => e.innings === 1 && (e.kind === 'batter_in' || e.kind === 'ball'));
  let first: TeamKey;
  if (opener?.kind === 'batter_in') first = sideOf(opener.payload.player);
  else if (opener?.kind === 'ball') first = sideOf(opener.payload.striker);
  else if (match.tossWinner && match.tossDecision) {
    const tossSide: TeamKey = match.tossWinner === match.teamA ? 'A' : 'B';
    first = match.tossDecision === 'bat' ? tossSide : other(tossSide);
  } else throw new Error(`Match ${match.id}: cannot tell which team bats first (no events and no toss)`);

  const mk = (bat: TeamKey): Innings => ({ bat, bowl: other(bat), ev: [], st: null, ns: null, bw: null, closed: false });
  const inn: Innings[] = [mk(first)];
  const legal = [0];

  for (const ev of live) {
    const k = ev.innings - 1;
    if (k > 1) throw new Error(`Match ${match.id}: the old engine cannot show innings ${ev.innings}`);
    if (k === 1 && inn.length === 1) {
      inn[0].closed = true;
      inn.push(mk(other(first)));
      legal.push(0);
    }
    const cur = inn[k];
    if (k !== inn.length - 1) throw new Error(`Match ${match.id}: event ${ev.seq} is for a closed innings`);
    switch (ev.kind) {
      case 'batter_in':
        cur[ev.payload.end === 'striker' ? 'st' : 'ns'] = indexIn(cur.bat, ev.payload.player);
        break;
      case 'bowler_change':
        cur.bw = indexIn(cur.bowl, ev.payload.bowler);
        break;
      case 'swap':
        [cur.st, cur.ns] = [cur.ns, cur.st];
        break;
      case 'ball': {
        const p = ev.payload;
        const b: Ball = {
          r: p.runs,
          x: p.extra === 'none' ? null : (p.extra as Extra),
          w: p.wicket ? { t: FROM_DISMISSAL[p.wicket.type], who: indexIn(cur.bat, p.wicket.playerOut) } : null,
          st: indexIn(cur.bat, p.striker),
          ns: indexIn(cur.bat, p.nonStriker),
          bw: indexIn(cur.bowl, p.bowler),
        };
        cur.ev.push(b);
        if (isLegal(b)) legal[k]++;
        Object.assign(cur, afterBall({ st: b.st, ns: b.ns, bw: b.bw }, b, legal[k]));
        break;
      }
      default:
        throw new Error(`Match ${match.id}: the old engine cannot show a '${ev.kind}' event`);
    }
  }

  let result: string | null = null;
  if (match.result) result = 'text' in match.result ? match.result.text : match.result.reason;
  if (result !== null) inn[inn.length - 1].closed = true;

  const team = (key: TeamKey) => ({ name: teamOf(key === 'A' ? match.teamA : match.teamB).name, pl: xi[key].map(nameOf) });
  return { cfg: { teams: { A: team('A'), B: team('B') }, overs: match.overs, first }, inn, result, sample: false };
}

// ---- live scoring helpers -------------------------------------------------

/**
 * Counts every change to a match's events: each append adds a row and each undo marks one
 * row, and rows are never removed. So the number only grows, and any change gives a new one.
 */
async function matchVersion(matchId: string): Promise<number> {
  const rows = await getDb().matchEvents.where('[matchId+seq]').between([matchId, Dexie.minKey], [matchId, Dexie.maxKey]).toArray();
  return rows.length + rows.filter((r) => r.deletedAt !== null).length;
}

export interface StoredMatch { m: LegacyMatch; version: number }

/** Reads a match with its events, teams and players in one transaction. Null when it does not exist or was removed. */
export async function loadLegacyMatch(matchId: string): Promise<StoredMatch | null> {
  const db = getDb();
  return db.transaction('r', [db.matches, db.matchEvents, db.teams, db.players], async () => {
    const match = await get('matches', matchId);
    if (!match || match.deletedAt !== null) return null;
    const [events, teams, players, version] = await Promise.all([
      listEvents(matchId),
      db.teams.bulkGet([match.teamA, match.teamB]),
      db.players.bulkGet([...match.xiA, ...match.xiB]),
      matchVersion(matchId),
    ]);
    return { m: toLegacyMatch(match, events, teams.filter((t) => !!t), players.filter((p) => !!p)), version };
  });
}

const MATCH_TABLES = () => {
  const db = getDb();
  return [db.teams, db.players, db.squadMembers, db.matches, db.matchEvents, db.outbox];
};

/** Stores a legacy-format match as new rows (used by New match and Load sample match). Returns the match id. */
export async function saveLegacyMatch(m: LegacyMatch): Promise<string> {
  return getDb().transaction('rw', MATCH_TABLES(), async () => (await insertLegacy(m, planEvents(m))).id);
}

/** Same JSON for the same data whatever the key order. */
const canon = (v: unknown): string =>
  JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

const eventKey = (e: { innings: number; kind: string; payload: unknown }) => canon([e.innings, e.kind, e.payload]);

/**
 * Makes the stored events of a match equal to the events the old engine state
 * `m` implies. Events that no longer fit (after undo) are undone from the end,
 * new ones are appended, then status and result are updated. Undo therefore
 * removes every event the undone action added (ball, swap, batter, bowler).
 * One transaction: a stopped or failed save changes nothing.
 * `version` is the stored version `m` was made from; when another tab has saved since
 * then, StaleMatchError is thrown and that tab's balls are kept. Returns the new version.
 */
export async function syncLegacyMatch(matchId: string, m: LegacyMatch, version: number): Promise<number> {
  return getDb().transaction('rw', MATCH_TABLES(), async () => {
    const match = await get('matches', matchId);
    if (!match) throw new RecordNotFoundError('matches', matchId);
    if ((await matchVersion(matchId)) !== version) throw new StaleMatchError();
    const ids = { A: match.xiA, B: match.xiB };
    const want = planEvents(m).map((p) => toEvent(p, ids));
    const have = await listEvents(matchId);
    let n = 0;
    while (n < have.length && n < want.length && eventKey(have[n]) === eventKey(want[n])) n++;
    for (let i = have.length; i > n; i--) await undoLastEvent(matchId);
    for (const e of want.slice(n)) await appendEvent(matchId, e);
    const status = m.result === null ? 'live' : 'completed';
    const result = resultOf(m, { A: match.teamA, B: match.teamB });
    if (match.status !== status || canon(match.result) !== canon(result)) await update('matches', matchId, { status, result });
    return matchVersion(matchId);
  });
}
