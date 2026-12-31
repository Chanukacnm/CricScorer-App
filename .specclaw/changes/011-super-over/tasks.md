# Tasks: Super over

**Change:** 011-super-over
**Created:** 2026-12-25
**Total Tasks:** 2

## Summary

One PR of about 260 production lines (cap 400). Starts after: 010. Every task carries its own tests.

## Tasks

### Wave 1

- [x] `T45` — Super over in the engine: start, limits, result, undo (AC-19, AC-80, AC-81, AC-82, AC-94, AC-150, AC-151, AC-152)
  - Files: lib/domain/engine.ts, lib/domain/engine.test.ts, lib/domain/actions.ts, lib/domain/standings.ts, lib/domain/leaders.ts, lib/db/matchStore.ts, lib/db/matchStore.test.ts, lib/db/pointsTable.test.ts, lib/db/knockout.test.ts, lib/db/career.test.ts
  - Estimate: medium
  - Kind: backend
  - Lines: about 130 production lines
  - Context: 33800

- [x] `T46` — Super over on the pad, board and scorecard (AC-19, AC-81, AC-82 e2e)
  - Files: components/scoring/Pad.tsx, components/scoring/Board.tsx, components/scoring/Scorecard.tsx, components/scoring/OversView.tsx, components/scoring/MatchMenu.tsx, e2e/super-over.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Lines: about 130 production lines
  - Context: 39800
  - Depends: T45

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
