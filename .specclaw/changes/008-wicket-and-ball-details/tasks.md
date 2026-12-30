# Tasks: Free hit, all-run fours and ball notes

**Change:** 008-wicket-and-ball-details
**Created:** 2026-12-25
**Total Tasks:** 2

## Summary

One PR of about 250 changed lines (cap 400). Starts after: 023. On 2026-12-30 T39 moved to `022-fielders`, and T40 was split into T40 and T73.

## Tasks

### Wave 1

- [x] `T73` — Free hit in the replay and the wicket rules, checked at save; text of an all-run 4 (AC-16, AC-17, AC-75, AC-91, SR-24)
  - Files: lib/domain/engine.ts, lib/domain/engine.test.ts, lib/domain/actions.ts, lib/domain/actions.test.ts, lib/domain/schemas.ts, lib/db/matchStore.ts, lib/db/matchStore.test.ts
  - Estimate: small
  - Kind: backend

- [x] `T40` — Free hit, boundary switch and note on the pad and in Ball by ball (AC-16, AC-17, AC-40, AC-58, AC-75)
  - Files: components/scoring/Pad.tsx, components/scoring/Scorer.tsx, components/scoring/WicketPanel.tsx, components/scoring/NoteField.tsx, components/scoring/Side.tsx, components/scoring/OversView.tsx, app/globals.css, e2e/ball-details.spec.ts
  - Estimate: small
  - Kind: frontend
  - Depends: T73

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
