# Tasks: Knockout

**Change:** 018-knockout
**Created:** 2026-12-29
**Total Tasks:** 3

## Summary

One PR of about 385 changed lines (cap 400). Starts after: 017.

## Tasks

### Wave 1

- [x] `T58` — The bracket worked out from the draw and the results (AC-24, AC-28)
  - Files: lib/domain/bracket.ts, lib/domain/bracket.test.ts, lib/domain/schemas.ts, lib/domain/schemas.test.ts
  - Estimate: small
  - Kind: backend

- [x] `T59` — Draw, winners move on, walk-over, tie and Undo (AC-28, AC-116, AC-117, AC-118, AC-119, AC-120, SR-32)
  - Files: lib/db/knockout.ts, lib/db/knockout.test.ts, lib/db/tournaments.ts, lib/db/tournaments.test.ts, lib/db/matchStore.ts, lib/db/matchStore.test.ts, lib/db/pointsTable.test.ts, lib/db/__tests__/kit.ts
  - Estimate: medium
  - Kind: backend
  - Depends: T58

- [x] `T60` — Format in the form, bracket on the page, walk-over in the match page (AC-28, AC-40, AC-58, AC-116, AC-117, AC-118, AC-119, AC-121)
  - Files: components/tournaments/Bracket.tsx, components/tournaments/FixtureList.tsx, components/tournaments/TournamentForm.tsx, components/match-setup/TeamStep.tsx, components/match-setup/Wizard.tsx, components/matches/MatchCard.tsx, app/tournament/page.tsx, app/match/page.tsx, app/globals.css, e2e/knockout.spec.ts, e2e/helpers.ts, e2e/tournament.spec.ts, e2e/fixtures.spec.ts, e2e/offline.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Depends: T59
