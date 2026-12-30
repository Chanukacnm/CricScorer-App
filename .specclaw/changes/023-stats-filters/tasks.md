# Tasks: Filters and last 10 innings

**Change:** 023-stats-filters
**Created:** 2026-12-30
**Total Tasks:** 2

## Summary

One PR of about 150 changed lines (cap 400). Starts after: 004.

## Tasks

### Wave 1

- [x] `T71` — The matches of a player with their choices, and the last innings (AC-32, AC-140, AC-141, AC-142, SR-37)
  - Files: lib/domain/career.ts, lib/domain/career.test.ts, lib/db/career.ts, lib/db/career.test.ts, lib/db/matchStore.ts, lib/db/pointsTable.ts, lib/db/pointsTable.test.ts, lib/db/leaders.test.ts
  - Estimate: medium
  - Kind: backend

- [x] `T72` — The filter and the last 10 innings on the player page (AC-33, AC-40, AC-58)
  - Files: components/players/Career.tsx, components/tournaments/TournamentList.tsx, app/globals.css, e2e/career.spec.ts, e2e/helpers.ts
  - Estimate: small
  - Kind: frontend
  - Depends: T71

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
