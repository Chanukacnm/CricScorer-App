# Tasks: Remove the old scoring engine

**Change:** 013-remove-old-engine
**Created:** 2026-12-25
**Total Tasks:** 1

## Summary

One PR of about 390 production lines (cap 400). Starts after: 012. Every task carries its own tests.

## Tasks

### Wave 1

- [ ] `T49` — Delete the old engine and save code; sample match on the new engine; importer keeps only what it needs (AC-85, AC-86, AC-87)
  - Files: lib/db/legacy.ts, lib/db/legacy.test.ts, lib/domain/scoring.ts, lib/domain/scoring.test.ts, lib/scoring.ts, lib/domain/sample.ts, lib/domain/engine.ts, lib/domain/actions.test.ts, app/page.tsx, components/nav/Startup.tsx, components/Setup.tsx
  - Estimate: medium
  - Kind: refactor
  - Lines: about 390 production lines
  - Context: 59000
  - Notes: about 100 lines are typed, the rest are deletions.

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
