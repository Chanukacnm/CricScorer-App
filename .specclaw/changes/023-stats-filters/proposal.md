# Proposal: Filters and last 10 innings

**Created:** 2026-12-30
**Status:** ✅ Approved (2026-12-30, as row 3 of `004-player-stats/split-plan.md`; the user said "Start filters")

## Problem

The career record of a player adds up all matches. The user cannot see one tournament, one team or one ball type alone, and cannot see the last innings.

## Proposed Solution

The career record gets one list, "Show", to choose what counts. Under the figures there is a table with the last 10 innings.

## Scope

### In Scope
- FR-24 Filters: all matches, one tournament, one team, one ball type
- FR-25 The last 10 innings with batting and bowling figures

### Out of Scope
- Two filters at the same time
- Filters on the leaders of a tournament
- Matches that stopped early (010) and super overs (011)

## Impact

- **Size:** bounded
- **Estimated production lines:** about 150 (cap 400)
- **Depends on:** 004

## Open Questions

None.
