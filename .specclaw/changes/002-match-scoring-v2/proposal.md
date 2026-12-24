# Proposal: Scoring engine v2

**Created:** 2026-12-24, narrowed 2026-12-25
**Status:** ✅ Approved (2026-12-25, whole M2 plan)

## Problem

The scoring engine works with player positions in a list and knows only the basic match. It cannot hold a fielder, a run out of the non-striker on a wide, or a 4 that was all run.

## Proposed Solution

Write a new engine in `lib/domain/engine.ts` that replays the stored match events with player ids. It gives its figures in the same shape as the old engine, so the screens can move to it in the next PR with small edits. No screen changes here.

Part of milestone M2 (item 5 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`). M2 is split into 9 changes, one small PR each: 002 and 006 to 013.

## Scope

### In Scope
- New engine: replay, figures, new events for each action, undo
- Fielders, caught and bowled, run out at either end on any delivery, boundary flag
- A comparison test: old and new engine must agree on every stored match

### Out of Scope
- The other M2 changes, and everything listed as out of scope in 001.

## Impact

- **Size:** architectural
- **Estimated production lines:** about 350 (cap 400)
- **Depends on:** 001 merged and deployed (done, see `m1-live-check.md`)

## Open Questions

None. Choices made in the plan are listed in `002-match-scoring-v2/design.md`.
