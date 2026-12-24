# Proposal: Match list and printable scorecard

**Created:** 2026-12-25
**Status:** ✅ Approved (2026-12-25, whole M2 plan)

## Problem

The Matches page is empty, and a scorecard can only be copied as text.

## Proposed Solution

Build the Matches page with filters, and a printable scorecard page.

Part of milestone M2 (item 5 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`). M2 is split into 9 changes, one small PR each: 002 and 006 to 013.

## Scope

### In Scope
- Matches page: in progress, upcoming, completed, filter by team
- `/match/print?id=` page, also saved for offline use

### Out of Scope
- The other M2 changes, and everything listed as out of scope in 001.

## Impact

- **Size:** bounded
- **Estimated production lines:** about 300 (cap 400)
- **Depends on:** 011

## Open Questions

None. Choices made in the plan are listed in `002-match-scoring-v2/design.md`.
