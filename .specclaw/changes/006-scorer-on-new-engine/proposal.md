# Proposal: Scoring screen on the new engine

**Created:** 2026-12-25
**Status:** ✅ Approved (2026-12-25, whole M2 plan)

## Problem

The scoring screen still uses the old engine, and each save compares the full event list to find what changed.

## Proposed Solution

Move the scoring screens and the save code to the new engine. Each tap saves only its own events. The user sees no new feature, and every existing browser test must pass unchanged.

Part of milestone M2 (item 5 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`). M2 is split into 9 changes, one small PR each: 002 and 006 to 013.

## Scope

### In Scope
- Scorer, Pad, Board, Side, Scorecard and Overs use the new engine
- Save: add the new events of one action, or undo one action, in one transaction with the two-tab check

### Out of Scope
- The other M2 changes, and everything listed as out of scope in 001.

## Impact

- **Size:** bounded
- **Estimated production lines:** about 330 (cap 400)
- **Depends on:** 002

## Open Questions

None. Choices made in the plan are listed in `002-match-scoring-v2/design.md`.
