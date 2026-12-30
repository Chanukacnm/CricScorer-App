// Typed read/write helpers over the Dexie database.
//
// Every write: (1) builds the full row, (2) validates it with the matching
// zod schema from lib/domain/schemas.ts (SR-7, SR-17), (3) writes the row and
// one outbox entry in ONE transaction. A row that fails validation throws a
// RowValidationError and nothing is written.
//
// Match events are append-only: appendEvent adds, undoLastEvent sets
// deletedAt on the last live event. Rows are never removed.

import Dexie from 'dexie';
import type { z } from 'zod';
import {
  matchEventSchema,
  matchSchema,
  playerSchema,
  squadMemberSchema,
  teamSchema,
  tournamentAdminSchema,
  tournamentSchema,
  tournamentTeamSchema,
} from '../domain/schemas';
import { checkNames } from '../domain/playerNames';
import type {
  Match,
  MatchEvent,
  MatchStatus,
  Player,
  SquadMember,
  Team,
  Tournament,
  TournamentAdmin,
  TournamentTeam,
} from '../domain/types';
import { getDb, type CricScorerDB, type EntityTableName, type OutboxEntry } from './schema';

interface RowOf {
  teams: Team;
  players: Player;
  squadMembers: SquadMember;
  tournaments: Tournament;
  tournamentTeams: TournamentTeam;
  tournamentAdmins: TournamentAdmin;
  matches: Match;
  matchEvents: MatchEvent;
}

const schemaOf: { [K in EntityTableName]: z.ZodType<RowOf[K]> } = {
  teams: teamSchema,
  players: playerSchema,
  squadMembers: squadMemberSchema,
  tournaments: tournamentSchema,
  tournamentTeams: tournamentTeamSchema,
  tournamentAdmins: tournamentAdminSchema,
  matches: matchSchema,
  matchEvents: matchEventSchema,
};

type CommonField = 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'rev';
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** Entity tables written with create/update/archive. Events use appendEvent/undoLastEvent. */
export type RecordTable = Exclude<EntityTableName, 'matchEvents'>;
export type NewRow<T extends RecordTable> = Omit<RowOf[T], CommonField>;
export type NewEvent = DistributiveOmit<MatchEvent, CommonField | 'matchId' | 'seq'>;

export class RowValidationError extends Error {
  readonly table: EntityTableName;
  readonly issues: z.core.$ZodIssue[];
  constructor(table: EntityTableName, issues: z.core.$ZodIssue[]) {
    const detail = issues.map((i) => `${i.path.join('.') || '(row)'}: ${i.message}`).join('; ');
    super(`Invalid ${table} row: ${detail}`);
    this.name = 'RowValidationError';
    this.table = table;
    this.issues = issues;
  }
}

export class RecordNotFoundError extends Error {
  constructor(table: EntityTableName, id: string) {
    super(`No ${table} record with id ${id}`);
    this.name = 'RecordNotFoundError';
  }
}

export const now = () => new Date().toISOString();

export class DuplicateTeamNameError extends Error {
  constructor(name: string) {
    super(`You already have an active team named "${name}". Choose a different name.`);
    this.name = 'DuplicateTeamNameError';
  }
}

/**
 * AC-4: refuses a second active team with the same name (case-insensitive, trimmed)
 * for the same owner. Call inside a transaction that includes the teams table.
 */
export async function assertUniqueTeamName(db: CricScorerDB, team: Team): Promise<void> {
  if (team.deletedAt !== null) return;
  const key = team.name.trim().toLowerCase();
  const clash = (await db.teams.toArray()).some(
    (t) => t.id !== team.id && t.deletedAt === null && t.ownerId === team.ownerId && t.name.trim().toLowerCase() === key,
  );
  if (clash) throw new DuplicateTeamNameError(team.name.trim());
}

/** A match row breaks a rule between its fields. The message is for the user. */
export class MatchRuleError extends Error {
  override name = 'MatchRuleError';
}

/** SR-23. Values that are not chosen yet (null, or an empty XI) are allowed. */
function assertMatchRules(m: Match): void {
  const all = [...m.xiA, ...m.xiB];
  if (m.teamA === m.teamB) throw new MatchRuleError('Choose two different teams.');
  if (new Set(all).size !== all.length) throw new MatchRuleError('A player can be only once in the two playing XIs.');
  const inside = (id: string | null, xi: string[]) => id === null || xi.includes(id);
  if (![m.captainA, m.keeperA].every((id) => inside(id, m.xiA)) || ![m.captainB, m.keeperB].every((id) => inside(id, m.xiB)))
    throw new MatchRuleError('The captain and the wicket-keeper must be in the playing XI of their team.');
  if (!inside(m.tossWinner, [m.teamA, m.teamB])) throw new MatchRuleError('The toss winner must be one of the two teams.');
}
const SETUP_FIELDS = ['teamA', 'teamB', 'xiA', 'xiB', 'captainA', 'captainB', 'keeperA', 'keeperB', 'tossWinner'];

export function validate<T extends EntityTableName>(table: T, row: unknown): RowOf[T] {
  const parsed = schemaOf[table].safeParse(row);
  if (!parsed.success) throw new RowValidationError(table, parsed.error.issues);
  return parsed.data;
}

/** Writes a validated row plus its outbox entry. Call inside a transaction on (table, outbox). */
export async function put<T extends EntityTableName>(db: CricScorerDB, table: T, row: RowOf[T], op: OutboxEntry['op']) {
  await db.table(table).put(row);
  await db.outbox.add({ table, id: row.id, op, payload: row, attempts: 0, createdAt: now() });
}

// ---- writes ---------------------------------------------------------------

export async function create<T extends RecordTable>(table: T, data: NewRow<T>): Promise<RowOf[T]> {
  const ts = now();
  const row = validate(table, {
    ...data,
    id: crypto.randomUUID(),
    ownerId: null,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
    rev: 1,
  });
  const db = getDb();
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    if (table === 'teams') await assertUniqueTeamName(db, row as Team);
    if (table === 'matches') assertMatchRules(row as Match);
    await put(db, table, row, 'upsert');
  });
  return row;
}

export async function update<T extends RecordTable>(
  table: T,
  id: string,
  patch: Partial<NewRow<T>>,
): Promise<RowOf[T]> {
  const db = getDb();
  return db.transaction('rw', db.table(table), db.outbox, async () => {
    const existing = (await db.table(table).get(id)) as RowOf[T] | undefined;
    if (!existing) throw new RecordNotFoundError(table, id);
    const row = validate(table, {
      ...existing,
      ...patch,
      id: existing.id,
      ownerId: existing.ownerId,
      createdAt: existing.createdAt,
      deletedAt: existing.deletedAt,
      updatedAt: now(),
      rev: existing.rev + 1,
    });
    if (table === 'teams') await assertUniqueTeamName(db, row as Team);
    // A change of only the status or result must also work for old rows that break a newer rule.
    if (table === 'matches' && SETUP_FIELDS.some((f) => f in patch)) assertMatchRules(row as Match);
    await put(db, table, row, 'upsert');
    return row;
  });
}

/** What to do with a record's image on save (see components/ui/ImagePicker). */
export type ImageChoice = { kind: 'keep' } | { kind: 'remove' } | { kind: 'new'; blob: Blob; mime: string };

/**
 * Saves a team or player together with its image in ONE transaction: the new media row, the
 * record row, its outbox entry, and removal of the replaced media row. If validation fails
 * nothing is written, so no unused media row is left behind.
 */
export async function saveWithImage<T extends 'teams' | 'players'>(
  table: T,
  id: string | null,
  field: T extends 'teams' ? 'logoPath' : 'photoPath',
  data: Omit<NewRow<T>, 'logoPath' | 'photoPath'>,
  choice: ImageChoice,
): Promise<RowOf[T]> {
  const db = getDb();
  return db.transaction('rw', db.table(table), db.outbox, db.media, async () => {
    const existing = id ? ((await db.table(table).get(id)) as Record<string, unknown> | undefined) : undefined;
    if (id && !existing) throw new RecordNotFoundError(table, id);
    const oldMediaId = (existing?.[field] as string | null | undefined) ?? null;
    let path = oldMediaId;
    if (choice.kind === 'remove') path = null;
    if (choice.kind === 'new') {
      path = crypto.randomUUID();
      await db.media.put({ id: path, blob: choice.blob, mime: choice.mime, uploaded: false });
    }
    const full = { ...data, [field]: path } as unknown as NewRow<T>;
    const row = id ? await update(table, id, full) : await create(table, full);
    if (oldMediaId && oldMediaId !== path) await db.media.delete(oldMediaId);
    return row;
  });
}

/** Soft delete: sets deletedAt. The row stays (old matches still point to it). */
export async function archive<T extends RecordTable>(table: T, id: string): Promise<RowOf[T]> {
  const db = getDb();
  return db.transaction('rw', db.table(table), db.outbox, async () => {
    const existing = (await db.table(table).get(id)) as RowOf[T] | undefined;
    if (!existing) throw new RecordNotFoundError(table, id);
    const ts = now();
    const row = validate(table, { ...existing, deletedAt: ts, updatedAt: ts, rev: existing.rev + 1 });
    await put(db, table, row, 'delete');
    return row;
  });
}

/** Links a player to a team. Returns the existing active link if there is one (pair is unique). */
export async function addToSquad(teamId: string, playerId: string): Promise<SquadMember> {
  const db = getDb();
  // One transaction, so two fast taps cannot add the player twice.
  return db.transaction('rw', db.squadMembers, db.outbox, async () => {
    const links = await db.squadMembers.where('[teamId+playerId]').equals([teamId, playerId]).toArray();
    const live = links.find((l) => l.deletedAt === null);
    return live ?? create('squadMembers', { teamId, playerId });
  });
}

/** Makes new players with these names and links them to a team: all of them, or none. Returns their ids, in order. */
export async function addPlayers(teamId: string, names: string[]): Promise<string[]> {
  const db = getDb();
  // The names are checked inside the transaction, so a second tap or tab cannot add them again.
  return db.transaction('rw', db.teams, db.players, db.squadMembers, db.outbox, async () => {
    const team = await get('teams', teamId);
    if (!team || team.deletedAt !== null) throw new RecordNotFoundError('teams', teamId);
    checkNames(names, (await listSquad(teamId)).map((e) => e.player.fullName));
    const ids: string[] = [];
    for (const fullName of names) {
      const p = await create('players', {
        fullName, shortName: null, role: 'batter', batHand: 'right', bowlStyle: 'none', jersey: null, photoPath: null,
      });
      await create('squadMembers', { teamId, playerId: p.id });
      ids.push(p.id);
    }
    return ids;
  });
}

/** Appends an event to a match with the next seq for that match. */
export async function appendEvent(matchId: string, event: NewEvent): Promise<MatchEvent> {
  const db = getDb();
  return db.transaction('rw', db.matches, db.matchEvents, db.outbox, async () => {
    if (!(await db.matches.get(matchId))) throw new RecordNotFoundError('matches', matchId);
    const last = await db.matchEvents
      .where('[matchId+seq]')
      .between([matchId, Dexie.minKey], [matchId, Dexie.maxKey])
      .last();
    const ts = now();
    const row = validate('matchEvents', {
      ...event,
      id: crypto.randomUUID(),
      ownerId: null,
      createdAt: ts,
      updatedAt: ts,
      deletedAt: null,
      rev: 1,
      matchId,
      seq: last ? last.seq + 1 : 0,
    });
    await put(db, 'matchEvents', row, 'upsert');
    return row;
  });
}

/** Marks the last live event of a match as deleted. Returns it, or null when there is nothing to undo. */
export async function undoLastEvent(matchId: string): Promise<MatchEvent | null> {
  const db = getDb();
  return db.transaction('rw', db.matchEvents, db.outbox, async () => {
    const last = await db.matchEvents
      .where('[matchId+seq]')
      .between([matchId, Dexie.minKey], [matchId, Dexie.maxKey])
      .reverse()
      .filter((e) => e.deletedAt === null)
      .first();
    if (!last) return null;
    const ts = now();
    const row = validate('matchEvents', { ...last, deletedAt: ts, updatedAt: ts, rev: last.rev + 1 });
    await put(db, 'matchEvents', row, 'delete');
    return row;
  });
}

// ---- reads ----------------------------------------------------------------

export async function get<T extends EntityTableName>(table: T, id: string): Promise<RowOf[T] | undefined> {
  return (await getDb().table(table).get(id)) as RowOf[T] | undefined;
}

export async function listActive<T extends EntityTableName>(table: T): Promise<RowOf[T][]> {
  const rows = (await getDb().table(table).toArray()) as RowOf[T][];
  return rows.filter((r) => r.deletedAt === null);
}

const contains = (q: string, ...values: (string | null)[]) =>
  values.some((v) => v !== null && v.toLowerCase().includes(q));

/** Active teams whose name or short name contains the search text, sorted by name. */
export async function searchTeams(search = ''): Promise<Team[]> {
  const q = search.trim().toLowerCase();
  const rows = await listActive('teams');
  return rows.filter((t) => contains(q, t.name, t.shortName)).sort((a, b) => a.name.localeCompare(b.name));
}

/** Active players whose full or short name contains the search text, sorted by name. */
export async function searchPlayers(search = ''): Promise<Player[]> {
  const q = search.trim().toLowerCase();
  const rows = await listActive('players');
  return rows
    .filter((p) => contains(q, p.fullName, p.shortName))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export interface SquadEntry {
  link: SquadMember;
  player: Player;
}

/** Active players linked to a team, sorted by name. A link to a missing player throws. */
export async function listSquad(teamId: string): Promise<SquadEntry[]> {
  const db = getDb();
  const links = (await db.squadMembers.where('teamId').equals(teamId).toArray()).filter((l) => l.deletedAt === null);
  const players = await db.players.bulkGet(links.map((l) => l.playerId));
  const entries: SquadEntry[] = [];
  links.forEach((link, i) => {
    const player = players[i];
    if (!player) throw new RecordNotFoundError('players', link.playerId);
    if (player.deletedAt === null) entries.push({ link, player });
  });
  return entries.sort((a, b) => a.player.fullName.localeCompare(b.player.fullName));
}

/** Active teams a player belongs to, sorted by name. */
export async function listPlayerTeams(playerId: string): Promise<Team[]> {
  const db = getDb();
  const links = (await db.squadMembers.where('playerId').equals(playerId).toArray()).filter((l) => l.deletedAt === null);
  const teams = await db.teams.bulkGet(links.map((l) => l.teamId));
  return teams
    .filter((t): t is Team => !!t && t.deletedAt === null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Map of player id to the active teams the player belongs to. */
export async function listTeamsByPlayer(): Promise<Map<string, Team[]>> {
  const db = getDb();
  const [links, teams] = await Promise.all([db.squadMembers.toArray(), db.teams.toArray()]);
  const byId = new Map(teams.filter((t) => t.deletedAt === null).map((t) => [t.id, t]));
  const out = new Map<string, Team[]>();
  for (const l of links) {
    const t = byId.get(l.teamId);
    if (l.deletedAt !== null || !t) continue;
    out.set(l.playerId, [...(out.get(l.playerId) ?? []), t]);
  }
  for (const list of out.values()) list.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

export interface MatchFilter {
  status?: MatchStatus;
  tournamentId?: string;
  teamId?: string;
  /** In the playing XI. */
  playerId?: string;
}

/** Active matches, newest start first (matches with no start time last). */
export async function listMatches(filter: MatchFilter = {}): Promise<Match[]> {
  const rows = await listActive('matches');
  return rows
    .filter(
      (m) =>
        (filter.status === undefined || m.status === filter.status) &&
        (filter.tournamentId === undefined || m.tournamentId === filter.tournamentId) &&
        (filter.teamId === undefined || m.teamA === filter.teamId || m.teamB === filter.teamId) &&
        (filter.playerId === undefined || m.xiA.includes(filter.playerId) || m.xiB.includes(filter.playerId)),
    )
    .sort((a, b) => (b.startsAt ?? '').localeCompare(a.startsAt ?? '') || b.createdAt.localeCompare(a.createdAt));
}

/** Live (not undone) events of a match in seq order. */
export async function listEvents(matchId: string): Promise<MatchEvent[]> {
  const rows = await getDb()
    .matchEvents.where('[matchId+seq]')
    .between([matchId, Dexie.minKey], [matchId, Dexie.maxKey])
    .toArray();
  return rows.filter((e) => e.deletedAt === null);
}
