# Tasks: Fielders, free hit and ball details

**Change:** 008-wicket-and-ball-details
**Created:** 2026-12-25
**Total Tasks:** 2

## Summary

One PR of about 300 production lines (cap 400). Starts after: 006 and 007. Every task carries its own tests.

**2026-12-30:** T39 moved to `022-fielders`. Only T40 is left here.

## Tasks

### Wave 1

- [ ] `T39` — Wicket panel with fielders, caught and bowled, run out on any delivery (AC-12, AC-13, AC-74, AC-91)
  - Files: components/scoring/WicketPanel.tsx, components/scoring/Pad.tsx, components/scoring/Scorer.tsx, components/scoring/Scorecard.tsx, lib/domain/actions.ts, lib/domain/actions.test.ts, lib/db/matchStore.ts, e2e/wicket.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Lines: about 170 production lines
  - Context: 43200

- [ ] `T40` — Free hit rule, boundary switch and ball note (AC-16, AC-17, AC-75)
  - Files: lib/domain/engine.ts, lib/domain/actions.ts, lib/domain/actions.test.ts, components/scoring/Pad.tsx, components/scoring/Side.tsx, e2e/ball-details.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Lines: about 130 production lines
  - Context: 38800
  - Depends: T39

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
