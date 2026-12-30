# Tasks: Groups and then a knockout

**Change:** 019-groups-and-knockout
**Created:** 2026-12-30
**Total Tasks:** 3

## Summary

One PR of about 380 changed lines (cap 400). Starts after: 021.

## Tasks

### Wave 1

- [x] `T63` — Who goes through and the seeds (AC-25, AC-129)
  - Files: lib/domain/groups.ts, lib/domain/groups.test.ts, lib/domain/standings.ts, lib/domain/standings.test.ts
  - Estimate: small
  - Kind: backend

- [x] `T64` — Groups, group fixtures, tables and the knockout from them (AC-125, AC-126, AC-127, AC-128, AC-129, AC-130, SR-34)
  - Files: lib/db/groups.ts, lib/db/groups.test.ts, lib/db/tournaments.ts, lib/db/tournaments.test.ts, lib/db/knockout.ts, lib/db/knockout.test.ts, lib/db/pointsTable.ts, lib/db/pointsTable.test.ts, lib/db/matchStore.ts, lib/db/__tests__/kit.ts
  - Estimate: medium
  - Kind: backend
  - Depends: T63

- [x] `T65` — Format, group choice, tables and knockout on the page (AC-40, AC-58, AC-125, AC-126, AC-127, AC-128, AC-129)
  - Files: components/tournaments/TournamentForm.tsx, components/tournaments/GroupPicker.tsx, components/tournaments/Qualifiers.tsx, components/tournaments/FixtureList.tsx, components/tournaments/PointsTable.tsx, components/match-setup/Wizard.tsx, app/tournament/page.tsx, app/globals.css, e2e/fixtures.spec.ts, e2e/groups.spec.ts, e2e/offline.spec.ts, e2e/helpers.ts
  - Estimate: medium
  - Kind: frontend
  - Depends: T64
