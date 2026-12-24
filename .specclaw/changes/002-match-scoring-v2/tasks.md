# Tasks: Scoring engine v2

**Change:** 002-match-scoring-v2
**Created:** 2026-12-25
**Total Tasks:** 2

## Summary

One PR of about 350 production lines (cap 400). Starts after: 001 merged and deployed (done, see `m1-live-check.md`). Every task carries its own tests. Tasks T10 to T16 of the first plan are replaced by T33 to T49 in changes 002 and 006 to 013.

## Tasks

### Wave 1

- [x] `T33` — Engine replay and figures: players by id, crease, overs, extras, fall of wickets, fielders, run outs, boundary flag (AC-11, AC-12, AC-13, AC-16, AC-64, AC-88)
  - Files: lib/domain/engine.ts, lib/domain/engine.test.ts, lib/domain/scoring.ts, lib/domain/types.ts
  - Estimate: large
  - Kind: backend
  - Lines: about 210 production lines
  - Context: 44600

- [x] `T34` — Engine actions and undo, comparison with the old engine, speed test (AC-63, AC-65, AC-66)
  - Files: lib/domain/actions.ts, lib/domain/actions.test.ts, lib/domain/engine.ts, lib/db/legacy.ts
  - Estimate: medium
  - Kind: backend
  - Lines: about 140 production lines
  - Context: 46400
  - Depends: T33

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
