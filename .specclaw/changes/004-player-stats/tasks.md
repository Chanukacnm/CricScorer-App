# Tasks: Player stats and career records

**Change:** 004-player-stats
**Created:** 2026-12-24
**Total Tasks:** 2

## Summary

**Split on 2026-12-30:** see `split-plan.md`. 022 (fielders) comes first; filters and the last 10 innings move to 023. This list is written again before the build of 004.

First plan, moved from 001. The first task needs change 003 to be merged and deployed. `/specclaw:plan` must split this list into smaller PRs before the build.

## Tasks

### Wave 1

- [ ] `T21` — Career and filtered stats engine (AC-31, AC-32)
  - Files: lib/domain/stats.ts, lib/domain/stats.test.ts, lib/domain/test-data.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000

- [ ] `T22` — Player stats on the player page: career table, filters, last 10 innings; deploy M4 (AC-33, AC-42)
  - Files: app/player/page.tsx, components/stats/CareerTable.tsx, components/stats/RecentInnings.tsx, components/stats/StatsFilter.tsx, e2e/stats.spec.ts
  - Estimate: small
  - Kind: frontend
  - Context: 38000
  - Depends: T21

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
