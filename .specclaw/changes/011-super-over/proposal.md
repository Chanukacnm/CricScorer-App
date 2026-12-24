# Proposal: Super over

**Created:** 2026-12-25
**Status:** ✅ Approved (2026-12-25, whole M2 plan)

## Problem

A tied match has no way to find a winner.

## Proposed Solution

Offer a super over when a match is tied, and another one if that is tied too.

Part of milestone M2 (item 5 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`). M2 is split into 9 changes, one small PR each: 002 and 006 to 013.

## Scope

### In Scope
- Super over innings, up to 3 batters and 1 bowler for each side
- Result names the super over winner
- Super over shown separately on the scorecard

### Out of Scope
- The other M2 changes, and everything listed as out of scope in 001.

## Impact

- **Size:** bounded
- **Estimated production lines:** about 260 (cap 400)
- **Depends on:** 010

## Open Questions

None. Choices made in the plan are listed in `002-match-scoring-v2/design.md`.
