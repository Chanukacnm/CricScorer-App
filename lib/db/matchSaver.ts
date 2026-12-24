import type { Match } from '../domain/scoring';
import { loadLegacyMatch, syncLegacyMatch, type StoredMatch } from './legacy';

interface Options {
  /** Some saves are waiting (true), or all are finished (false). */
  onSaving: (saving: boolean) => void;
  /**
   * A save failed. `stored` is what the database really holds, and the screen must show it.
   * It is null when the database could not be read either.
   */
  onFailed: (stored: Match | null, cause: unknown) => void;
  io?: { load: typeof loadLegacyMatch; sync: typeof syncLegacyMatch };
}

/**
 * Saves the states of one open match, one at a time and in order. Every state was made from
 * the one before it, so when a save fails, all states made before the screen was put back
 * are dropped too. Saving them would undo balls from another tab.
 */
export class MatchSaver {
  private queue: Promise<void> = Promise.resolve();
  private pending = 0;
  private batch = 0;

  constructor(
    private readonly matchId: string,
    private version: number,
    private readonly opt: Options,
  ) {}

  save(m: Match): Promise<void> {
    const mine = this.batch;
    const { load, sync } = this.opt.io ?? { load: loadLegacyMatch, sync: syncLegacyMatch };
    if (this.pending++ === 0) this.opt.onSaving(true);
    this.queue = this.queue.then(async () => {
      if (mine === this.batch) {
        try {
          this.version = await sync(this.matchId, m, this.version);
        } catch (cause) {
          let stored: StoredMatch | null = null;
          try {
            stored = await load(this.matchId);
          } catch (e) {
            console.error('CricScorer: could not read the match again', e);
          }
          // No await from here on: the new batch, the version and the screen change together.
          // A tap made during the read above was still made on the old screen, so it is dropped.
          if (stored) this.version = stored.version;
          this.batch++;
          this.opt.onFailed(stored && stored.m, cause);
        }
      }
      if (--this.pending === 0) this.opt.onSaving(false);
    });
    return this.queue;
  }

  /** Takes a match read from the database. True when it is newer than the screen, so the screen must show it. */
  accept(stored: StoredMatch): boolean {
    if (this.pending > 0 || stored.version <= this.version) return false;
    this.version = stored.version;
    return true;
  }
}
