# Tasks: Create a tournament

**Change:** 003-tournaments
**Created:** 2026-12-24, split on 2026-12-26
**Total Tasks:** 2

## Summary

One PR of about 350 changed lines (cap 400). Starts after: 015. The first tasks T17 to T20 covered all tournament work. They are replaced by the tasks of 003 and 016 to 020 (`split-plan.md`).

## Tasks

### Wave 1

- [x] `T52` — Save, load and list tournaments with their teams (AC-106, SR-29)
  - Files: lib/db/tournaments.ts, lib/db/tournaments.test.ts, lib/db/hooks.ts
  - Estimate: small
  - Kind: backend

- [x] `T53` — Tournament list, form and page (AC-1, AC-40, AC-58, AC-102, AC-103, AC-104, AC-105)
  - Files: app/tournaments/page.tsx, app/tournament/page.tsx, components/tournaments/TournamentForm.tsx, components/tournaments/TournamentList.tsx, components/nav/AppNav.tsx, components/match-setup/TeamStep.tsx, public/sw.js, e2e/tournament.spec.ts, e2e/offline.spec.ts, e2e/match-setup.spec.ts, e2e/security-headers.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Depends: T52
