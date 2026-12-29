# Tasks: Swap two teams in the draw

**Change:** 021-swap-draw
**Created:** 2026-12-29
**Total Tasks:** 2

## Summary

One PR of about 60 changed lines (cap 400). Starts after: 018.

## Tasks

### Wave 1

- [x] `T61` — Swap the seeds of two teams and correct the matches (AC-122, AC-123, AC-124, SR-33)
  - Files: lib/db/knockout.ts, lib/db/knockout.test.ts
  - Estimate: small
  - Kind: backend

- [x] `T62` — Swap form on the tournament page (AC-40, AC-58, AC-122, AC-124)
  - Files: components/tournaments/SwapTeams.tsx, components/tournaments/FixtureList.tsx, e2e/knockout.spec.ts, e2e/offline.spec.ts
  - Estimate: small
  - Kind: frontend
  - Depends: T61
