# Proposal: Points table

**Created:** 2026-12-29
**Status:** ✅ Approved (2026-12-26, as row 4 of `003-tournaments/split-plan.md`; the user said "Start points table" on 2026-12-29)

## Problem

The tournament page shows the result of each match, but not who leads the league. The organiser must add up the points and the net run rate by hand.

## Proposed Solution

The tournament page shows a points table with net run rate (NRR). It is worked out from the stored balls each time, so it is always up to date, also after Undo.

## Scope

### In Scope
- P, W, L, T, NR, points and NRR of every team, with the points values of the tournament
- Order: points, then NRR, then head-to-head, then name
- A clear error in place of the table when the record of a finished match is broken

### Out of Scope
- A way to record a no result, abandoned match or shorter match (010). The table already counts no result.
- Knockout (018), one table per group (019), leaders (020)
- Points taken away or added by hand; bonus points

## Impact

- **Size:** bounded
- **Estimated production lines:** about 200 (cap 400)
- **Depends on:** 016

## Open Questions

None.
