// Dexie (IndexedDB) database for CricScorer. Version 1.
//
// Every entity row has the common fields from lib/domain/schemas.ts
// (id, ownerId, createdAt, updatedAt, deletedAt, rev). IndexedDB cannot
// index null, so "active" (deletedAt === null) is filtered in code.
//
// No localStorage fallback: if IndexedDB is missing or cannot open, a
// StorageUnavailableError is thrown and the UI must show it (spec edge case).

import Dexie, { type EntityTable } from 'dexie';
import type {
  Match,
  MatchEvent,
  Player,
  SquadMember,
  Team,
  Tournament,
  TournamentAdmin,
  TournamentTeam,
} from '../domain/types';

export const DB_NAME = 'CricScorerDB';

export class StorageUnavailableError extends Error {
  constructor(message = 'IndexedDB is not available in this browser, so data cannot be saved.', options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'StorageUnavailableError';
  }
}

/** Tables that hold synced entity rows (everything except outbox, media, meta). */
export type EntityTableName =
  | 'teams'
  | 'players'
  | 'squadMembers'
  | 'tournaments'
  | 'tournamentTeams'
  | 'tournamentAdmins'
  | 'matches'
  | 'matchEvents';

export interface OutboxEntry {
  /** Auto-increment key; sets the upload order. */
  seq: number;
  table: EntityTableName;
  id: string;
  op: 'upsert' | 'delete';
  payload: unknown;
  attempts: number;
  createdAt: string;
}

export interface MediaRow {
  id: string;
  blob: Blob;
  mime: string;
  uploaded: boolean;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

export class CricScorerDB extends Dexie {
  teams!: EntityTable<Team, 'id'>;
  players!: EntityTable<Player, 'id'>;
  squadMembers!: EntityTable<SquadMember, 'id'>;
  tournaments!: EntityTable<Tournament, 'id'>;
  tournamentTeams!: EntityTable<TournamentTeam, 'id'>;
  tournamentAdmins!: EntityTable<TournamentAdmin, 'id'>;
  matches!: EntityTable<Match, 'id'>;
  matchEvents!: EntityTable<MatchEvent, 'id'>;
  outbox!: EntityTable<OutboxEntry, 'seq'>;
  media!: EntityTable<MediaRow, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;

  constructor() {
    super(DB_NAME);
    this.version(1).stores({
      teams: 'id, name',
      players: 'id, fullName',
      squadMembers: 'id, teamId, playerId, [teamId+playerId]',
      tournaments: 'id, startsOn',
      tournamentTeams: 'id, tournamentId, teamId',
      tournamentAdmins: 'id, tournamentId',
      matches: 'id, [status+startsAt], tournamentId, teamA, teamB',
      // Unique per match: two events can never share a seq.
      matchEvents: 'id, &[matchId+seq]',
      outbox: '++seq, table, id',
      media: 'id',
      meta: 'key',
    });
  }
}

let instance: CricScorerDB | null = null;

/** Returns the shared database. Throws StorageUnavailableError when IndexedDB is missing. */
export function getDb(): CricScorerDB {
  if (instance) return instance;
  if (typeof globalThis.indexedDB === 'undefined' || globalThis.indexedDB === null) {
    throw new StorageUnavailableError();
  }
  instance = new CricScorerDB();
  return instance;
}

/** Opens the database now, so a browser that refuses IndexedDB fails with a clear error. */
export async function openDb(): Promise<CricScorerDB> {
  const db = getDb();
  try {
    await db.open();
  } catch (err) {
    throw new StorageUnavailableError('IndexedDB could not be opened, so data cannot be saved.', { cause: err });
  }
  return db;
}

/**
 * Await one of our own async functions inside a transaction through this. Dexie finds the open transaction
 * by a mark that a plain `await` can lose while other reads run on the page. Then the next read is outside
 * the transaction, and it fails with "Transaction committed too early".
 */
export const inside = <T>(step: T | Promise<T>): Promise<T> => Dexie.Promise.resolve(step) as unknown as Promise<T>;

/** Closes the connection. The next getDb() opens a fresh one (used to simulate a reload). */
export function closeDb(): void {
  instance?.close();
  instance = null;
}

/** Deletes the whole database. For tests only. */
export async function deleteDb(): Promise<void> {
  const db = getDb();
  instance = null;
  await db.delete();
}
