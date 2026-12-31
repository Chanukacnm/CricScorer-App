# Tasks: Overs reduction and no result

**Change:** 010-overs-reduction-and-no-result
**Created:** 2026-12-25
**Total Tasks:** 2

## Summary

One PR of about 280 production lines (cap 400). Starts after: 009. Every task carries its own tests.

## Tasks

### Wave 1

- [x] `T43` — Engine rules for reduced overs, revised target, no result and abandoned (AC-18, AC-20, AC-78, AC-79, AC-92, AC-93, AC-146, AC-147, AC-148)
  - Files: lib/domain/engine.ts, lib/domain/engine.test.ts, lib/domain/actions.ts, lib/domain/actions.test.ts, lib/domain/schemas.ts, lib/domain/schemas.test.ts, lib/domain/standings.ts, lib/domain/standings.test.ts, lib/domain/leaders.ts, lib/domain/leaders.test.ts, lib/domain/bracket.ts, lib/domain/bracket.test.ts, lib/db/matchStore.ts, lib/db/matchStore.test.ts, lib/db/pointsTable.ts, lib/db/pointsTable.test.ts, lib/db/career.ts, lib/db/career.test.ts, lib/db/knockout.ts, lib/db/knockout.test.ts
  - Estimate: medium
  - Kind: backend
  - Lines: about 140 production lines
  - Context: 34400

- [x] `T44` — Reduce overs and End without a result in the menu; board and scorecard lines (AC-18, AC-20, AC-78, AC-147, AC-149 e2e)
  - Files: components/scoring/OversMenu.tsx, components/scoring/MatchMenu.tsx, components/scoring/Pad.tsx, components/scoring/Board.tsx, components/scoring/Scorecard.tsx, components/scoring/OversView.tsx, components/matches/MatchCard.tsx, components/tournaments/Bracket.tsx, app/match/page.tsx, app/globals.css, e2e/overs-reduction.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Lines: about 140 production lines
  - Context: 38400
  - Depends: T43

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
