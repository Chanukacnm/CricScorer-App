// Helpers for the engine tests: a match setup, stored event rows, and a small scorer.
import { replay, type Setup, type State } from '../engine';
import { matchEventSchema } from '../schemas';
import type { EventDraft, MatchEvent } from '../types';

export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const MATCH = uuid(1);
const xi = (p: string, base: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: uuid(base + i), name: `${p}${i + 1}` }));

export const setup = (over: Partial<Setup> = {}, size = 4): Setup => ({
  id: MATCH, overs: 2, first: 'A',
  teams: {
    A: { id: uuid(2), name: 'Alpha', xi: xi('a', 100, size), keeper: null },
    B: { id: uuid(3), name: 'Beta', xi: xi('b', 200, size), keeper: null },
  },
  ...over,
});
export const a = (n: number) => uuid(99 + n);
export const b = (n: number) => uuid(199 + n);

/** Stored rows for drafts. Each row must pass the same schema the database uses. */
export function rows(drafts: EventDraft[], from = 0): MatchEvent[] {
  const at = '2026-12-25T10:00:00.000Z';
  return drafts.map((d, i) => matchEventSchema.parse({
    ...d, id: uuid(10_000 + from + i), ownerId: null, createdAt: at, updatedAt: at, deletedAt: null, rev: 1, matchId: MATCH, seq: from + i,
  }));
}

/** Scores a match through actions, as the screen will. */
export class Game {
  events: MatchEvent[] = [];
  state!: State;
  constructor(readonly cfg: Setup) { if (cfg.first) this.state = replay(cfg, []); }
  add(drafts: EventDraft[]) {
    this.events = [...this.events, ...rows(drafts, this.events.length)];
    this.state = replay(this.cfg, this.events);
    return this;
  }
  remove(gone: MatchEvent[]) {
    const ids = new Set(gone.map((e) => e.id));
    this.events = this.events.map((e) => (ids.has(e.id) ? { ...e, deletedAt: e.createdAt } : e));
    this.state = replay(this.cfg, this.events);
    return this;
  }
  get inn() { return this.state.inn[this.state.inn.length - 1]; }
}
