# Tasks: Player career record

**Change:** 004-player-stats
**Created:** 2026-12-24, rewritten 2026-12-30 after the split
**Total Tasks:** 3

## Summary

One PR of about 200 changed lines (cap 400). Starts after: 022.

## Tasks

### Wave 1

- [x] `T21` — Fours, maidens and fielding in the figures of a match, and the career figures (AC-31, AC-137)
  - Files: lib/domain/career.ts, lib/domain/career.test.ts, lib/domain/leaders.ts, lib/domain/leaders.test.ts
  - Estimate: medium
  - Kind: backend

- [x] `T70` — The career from the stored matches (AC-138, AC-139, SR-36)
  - Files: lib/db/career.ts, lib/db/career.test.ts, lib/db/pointsTable.ts, lib/db/pointsTable.test.ts, lib/db/leaders.test.ts, lib/db/matchStore.ts, lib/db/repo.ts, lib/db/schema.ts, lib/db/hooks.ts, app/tournament/page.tsx
  - Estimate: small
  - Kind: backend
  - Depends: T21

- [x] `T22` — The career record on the player page (AC-33, AC-40, AC-58, AC-139)
  - Files: components/players/Career.tsx, app/player/page.tsx, app/globals.css, e2e/career.spec.ts, e2e/helpers.ts
  - Estimate: small
  - Kind: frontend
  - Depends: T70
