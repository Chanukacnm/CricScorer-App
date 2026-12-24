# Tasks: Overs reduction and no result

**Change:** 010-overs-reduction-and-no-result
**Created:** 2026-12-25
**Total Tasks:** 2

## Summary

One PR of about 280 production lines (cap 400). Starts after: 009. Every task carries its own tests.

## Tasks

### Wave 1

- [ ] `T43` — Engine rules for reduced overs, revised target, no result and abandoned (AC-18, AC-20, AC-78, AC-79, AC-92, AC-93)
  - Files: lib/domain/engine.ts, lib/domain/engine.test.ts, lib/domain/actions.ts, lib/domain/actions.test.ts, lib/domain/schemas.ts, lib/domain/schemas.test.ts, lib/db/matchStore.ts
  - Estimate: medium
  - Kind: backend
  - Lines: about 140 production lines
  - Context: 34400

- [ ] `T44` — Reduce overs and End without a result in the menu; board and scorecard lines (AC-18, AC-20, AC-78 e2e)
  - Files: components/scoring/MatchMenu.tsx, components/scoring/Board.tsx, components/scoring/Scorecard.tsx, app/page.tsx, e2e/overs-reduction.spec.ts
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
