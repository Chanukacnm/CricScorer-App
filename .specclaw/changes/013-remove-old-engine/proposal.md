# Proposal: Remove the old scoring engine

**Created:** 2026-12-25
**Status:** ✅ Approved (2026-12-25, whole M2 plan)

## Problem

After 006 to 012 the old engine and its save code are not used by any screen. Two engines in the repo can confuse later work.

## Proposed Solution

Delete the unused code. Keep only what the one-time move of the old `cricscorer.v1` match needs.

Part of milestone M2 (item 5 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`). M2 is split into 9 changes, one small PR each: 002 and 006 to 013.

## Scope

### In Scope
- Delete the reverse mapper, the old save code and the old scoring actions
- Build the sample match with the new engine

### Out of Scope
- The other M2 changes, and everything listed as out of scope in 001.

## Impact

- **Size:** bounded
- **Estimated production lines:** about 390 (cap 400)
- **Depends on:** 012

## Open Questions

None. Choices made in the plan are listed in `002-match-scoring-v2/design.md`.
