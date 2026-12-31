# Tasks: Retired batters and penalty runs

**Change:** 009-retire-and-penalty
**Created:** 2026-12-25
**Total Tasks:** 2

## Summary

One PR of about 280 production lines (cap 400). Starts after: 008. Every task carries its own tests.

## Tasks

### Wave 1

- [ ] `T41` — Engine rules for retirements, penalty runs and end of innings (AC-14, AC-15, AC-76, AC-77, AC-143, AC-144)
  - Files: lib/domain/engine.ts, lib/domain/engine.test.ts, lib/domain/actions.ts, lib/domain/actions.test.ts, lib/domain/schemas.ts, lib/domain/schemas.test.ts, lib/domain/standings.ts, lib/domain/standings.test.ts, lib/domain/leaders.test.ts, lib/db/matchStore.test.ts
  - Estimate: medium
  - Kind: backend
  - Lines: about 140 production lines
  - Context: 38400

- [ ] `T42` — Match menu with Retire batter and Penalty runs, batter list with returning batters, scorecard lines (AC-14, AC-15 menu part, AC-145)
  - Files: components/scoring/MatchMenu.tsx, components/scoring/Pad.tsx, components/scoring/Scorer.tsx, components/scoring/Board.tsx, components/scoring/Side.tsx, components/scoring/Scorecard.tsx, components/scoring/OversView.tsx, e2e/match-menu.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Lines: about 140 production lines
  - Context: 44400
  - Depends: T41

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
