# Tasks: Tournaments

**Change:** 003-tournaments
**Created:** 2026-12-24
**Total Tasks:** 4

## Summary

First plan, moved from 001. The first task needs changes 002, 006, 007 and 014 to be merged and deployed (order chosen by the user on 2026-12-26). `/specclaw:plan` must split this list into smaller PRs before the build.

## Tasks

### Wave 1

- [ ] `T17` — Fixture generation: round robin (single/double), knockout with byes, groups + knockout seeding (AC-23, AC-24, AC-25)
  - Files: lib/domain/fixtures.ts, lib/domain/fixtures.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000

- [ ] `T18` — Points table with NRR, knockout progression, leaderboards (AC-26, AC-27, AC-28, AC-29)
  - Files: lib/domain/standings.ts, lib/domain/standings.test.ts, lib/domain/bracket.ts, lib/domain/bracket.test.ts, lib/domain/leaders.ts, lib/domain/leaders.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 56000
  - Depends: T17

- [ ] `T19` — Tournament create, team picker, fixture list and fixture editing; start a fixture as a match, tournament filter on the Matches list (FR-17, FR-18, AC-21)
  - Files: app/tournaments/page.tsx, app/tournament/new/page.tsx, app/tournament/page.tsx, components/tournaments/TournamentForm.tsx, components/tournaments/Fixtures.tsx, components/tournaments/FixtureEdit.tsx, components/match-setup/Wizard.tsx, e2e/tournament.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T18

- [ ] `T20` — Points table, bracket and leaderboard tabs; walk-over; deploy M3 (AC-28 e2e, AC-42)
  - Files: components/tournaments/PointsTable.tsx, components/tournaments/Bracket.tsx, components/tournaments/Leaders.tsx, app/tournament/page.tsx, e2e/tournament-standings.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T19

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
