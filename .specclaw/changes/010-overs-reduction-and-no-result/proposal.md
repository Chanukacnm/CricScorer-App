# Proposal: Overs reduction and no result

**Created:** 2026-12-25
**Status:** ✅ Approved (2026-12-25, whole M2 plan)

## Problem

A match shortened by rain, or stopped, cannot be finished correctly in the app.

## Proposed Solution

Add Reduce overs and End match without a result to the match menu, with the engine rules. The scorer types the revised target. The app does not calculate DLS.

Part of milestone M2 (item 5 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`). M2 is split into 9 changes, one small PR each: 002 and 006 to 013.

## Scope

### In Scope
- Reduce overs in the 1st or 2nd innings
- Revised target typed by the scorer
- No result and abandoned, with a reason

### Out of Scope
- The other M2 changes, and everything listed as out of scope in 001.

## Impact

- **Size:** bounded
- **Estimated production lines:** about 280 (cap 400)
- **Depends on:** 009

## Open Questions

None. Choices made in the plan are listed in `002-match-scoring-v2/design.md`.
