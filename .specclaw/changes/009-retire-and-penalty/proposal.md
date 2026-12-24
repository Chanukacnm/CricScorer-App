# Proposal: Retired batters and penalty runs

**Created:** 2026-12-25
**Status:** ✅ Approved (2026-12-25, whole M2 plan)

## Problem

A batter who is hurt cannot leave the field without a wicket, and penalty runs cannot be scored.

## Proposed Solution

Add a match menu with Retire batter and Penalty runs, and the engine rules for both.

Part of milestone M2 (item 5 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`). M2 is split into 9 changes, one small PR each: 002 and 006 to 013.

## Scope

### In Scope
- Retired hurt (can come back) and retired out (a wicket)
- 5 penalty runs to either side
- End innings when only retired hurt batters are left

### Out of Scope
- The other M2 changes, and everything listed as out of scope in 001.

## Impact

- **Size:** bounded
- **Estimated production lines:** about 280 (cap 400)
- **Depends on:** 008

## Open Questions

None. Choices made in the plan are listed in `002-match-scoring-v2/design.md`.
