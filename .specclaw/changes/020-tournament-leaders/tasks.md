# Tasks: Tournament leaders

**Change:** 020-tournament-leaders
**Created:** 2026-12-30
**Total Tasks:** 3

## Summary

One PR of about 330 changed lines (cap 400). Starts after: 019.

## Tasks

### Wave 1

- [x] `T66` — Player figures of a match and the seven lists (AC-29, AC-131, AC-132)
  - Files: lib/domain/leaders.ts, lib/domain/leaders.test.ts
  - Estimate: small
  - Kind: backend

- [x] `T67` — The lists from the stored matches (AC-133, AC-135, SR-35)
  - Files: lib/db/leaders.ts, lib/db/leaders.test.ts, lib/db/pointsTable.ts, lib/db/pointsTable.test.ts, lib/db/matchStore.ts, lib/db/hooks.ts
  - Estimate: small
  - Kind: backend
  - Depends: T66

- [x] `T68` — The part "Leaders" on the tournament page (AC-40, AC-58, AC-134, SR-35)
  - Files: components/tournaments/Leaders.tsx, app/tournament/page.tsx, app/globals.css, e2e/leaders.spec.ts, e2e/helpers.ts, e2e/points-table.spec.ts
  - Estimate: small
  - Kind: frontend
  - Depends: T67
