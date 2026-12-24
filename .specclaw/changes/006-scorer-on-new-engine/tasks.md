# Tasks: Scoring screen on the new engine

**Change:** 006-scorer-on-new-engine
**Created:** 2026-12-25
**Total Tasks:** 2

## Summary

One PR of about 330 production lines (cap 400). Starts after: 002. Every task carries its own tests.

## Tasks

### Wave 1

- [ ] `T35` — Match store: load, save one action, undo one action; MatchSaver on changes (AC-68, AC-89)
  - Files: lib/db/matchStore.ts, lib/db/matchStore.test.ts, lib/db/matchSaver.ts, lib/db/matchSaver.test.ts, lib/db/repo.ts
  - Estimate: medium
  - Kind: backend
  - Lines: about 150 production lines
  - Context: 45000

- [ ] `T36` — Scoring screens on the new engine (AC-67, AC-69)
  - Files: app/match/page.tsx, components/scoring/Scorer.tsx, components/scoring/Pad.tsx, components/scoring/Board.tsx, components/scoring/Side.tsx, components/scoring/Scorecard.tsx, components/scoring/OversView.tsx, components/scoring/Chip.tsx, lib/domain/engine.ts, e2e/m1-data.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Lines: about 180 production lines
  - Context: 47800
  - Depends: T35

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
