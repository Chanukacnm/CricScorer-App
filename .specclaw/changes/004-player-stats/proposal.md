# Proposal: Player career record

**Created:** 2026-12-24
**Status:** ✅ Approved (2026-12-20 as part of 001; the split on 2026-12-30, see `split-plan.md`; the user said "Start career table" on 2026-12-30)

## Problem

Every ball is stored, but the player page has no career record.

## Proposed Solution

The player page shows a career record: batting, bowling and fielding, from all finished matches on this device.

## Scope

### In Scope
- FR-23 Career figures over all finished matches

### Out of Scope
- FR-24 filters and FR-25 last 10 innings (023)
- Matches that stopped early (010) and super overs (011)

## Impact

- **Size:** bounded
- **Estimated production lines:** about 200 (cap 400)
- **Depends on:** 020, 022

## Open Questions

None.
