# Tasks: Points table

**Change:** 017-points-table
**Created:** 2026-12-29
**Total Tasks:** 2

## Summary

One PR of about 200 changed lines (cap 400). Starts after: 016.

## Tasks

### Wave 1

- [x] `T56` — Points, net run rate and order, worked out from the stored balls (AC-20, AC-26, AC-27, AC-114, SR-31)
  - Files: lib/domain/standings.ts, lib/domain/standings.test.ts, lib/db/pointsTable.ts, lib/db/pointsTable.test.ts, lib/db/matchStore.ts, lib/db/hooks.ts
  - Estimate: small
  - Kind: backend

- [x] `T57` — The table on the tournament page (AC-40, AC-58, AC-113, AC-114, AC-115)
  - Files: components/tournaments/PointsTable.tsx, app/tournament/page.tsx, app/globals.css, e2e/points-table.spec.ts, e2e/helpers.ts, e2e/fixtures.spec.ts, e2e/offline.spec.ts
  - Estimate: small
  - Kind: frontend
  - Depends: T56
