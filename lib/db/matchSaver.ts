import { loadMatch, saveAction, type Change, type StoredMatch } from './matchStore';

interface Options {
  /** Some saves are waiting (true), or all are finished (false). */
  onSaving: (saving: boolean) => void;
  /**
   * A save failed. `stored` is what the database really holds, and the screen must show it.
   * It is null when the database could not be read either.
   */
  onFailed: (stored: StoredMatch | null, cause: unknown) => void;
  io?: { load: typeof loadMatch; save: typeof saveAction };
}

/**
 * Saves the actions of one open match, one at a time and in order. Every action was made on
 * the score before it, so when a save fails, all actions made before the screen was put back
 * are dropped too. They belong to a score that was never stored.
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

  save(change: Change): Promise<void> {
    const mine = this.batch;
    const { load, save } = this.opt.io ?? { load: loadMatch, save: saveAction };
    if (this.pending++ === 0) this.opt.onSaving(true);
    this.queue = this.queue.then(async () => {
      if (mine === this.batch) {
        try {
          this.version = await save(this.matchId, this.version, change);
        } catch (cause) {
          let stored: StoredMatch | null = null;
          try {
            stored = await load(this.matchId);
          } catch (e) {
            console.error('CricScorer: could not read the match again', e);
          }
          // No await from here on: the new batch, the version and the screen change together.
          // A tap made during the read above was still made on the old screen, so it is dropped.
          // When it could not be read, the screen may be wrong: -1 refuses the next save, which reads it again.
          this.version = stored ? stored.version : -1;
          this.batch++;
          this.opt.onFailed(stored, cause);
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
