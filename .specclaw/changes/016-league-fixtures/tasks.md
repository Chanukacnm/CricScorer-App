# Tasks: League fixtures

**Change:** 016-league-fixtures
**Created:** 2026-12-28
**Total Tasks:** 2

## Summary

One PR of about 300 changed lines (cap 400). Starts after: 003.

## Tasks

### Wave 1

- [ ] `T54` — Round robin, make and remove fixtures, and the rules of the write path (AC-23, AC-110, AC-111, SR-30)
  - Files: lib/domain/fixtures.ts, lib/domain/fixtures.test.ts, lib/db/tournaments.ts, lib/db/tournaments.test.ts, lib/db/matchStore.ts, lib/db/matchStore.test.ts
  - Estimate: small
  - Kind: backend

- [ ] `T55` — Fixture list, match setup of a fixture, and Home (AC-40, AC-58, AC-107, AC-108, AC-109, AC-110, AC-111, AC-112)
  - Files: components/tournaments/FixtureList.tsx, components/matches/MatchCard.tsx, app/tournament/page.tsx, app/match/page.tsx, app/page.tsx, components/match-setup/Wizard.tsx, components/match-setup/TeamStep.tsx, components/tournaments/TournamentForm.tsx, e2e/fixtures.spec.ts, e2e/offline.spec.ts, e2e/tournament.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Depends: T54
