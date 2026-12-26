# Tasks: Match setup, save path and toss

**Change:** 007-match-setup
**Created:** 2026-12-25
**Total Tasks:** 2

## Summary

One PR of about 160 changed lines (cap 400). Starts after: 006. Split from 007 on 2026-12-26, by the rule in `002-match-scoring-v2/design.md` (Risks): both parts together are about 520 changed lines, over the 400-line cap.

## Tasks

### Wave 1

- [x] `T37` — Save path of the setup with its rules, and the checks of the steps (AC-9 part, AC-70 part, AC-90)
  - Files: lib/db/repo.ts, lib/db/matchStore.ts, lib/db/matchStore.test.ts, lib/db/legacy.ts, lib/db/legacy.test.ts, components/match-setup/draft.ts, components/match-setup/draft.test.ts
  - Estimate: medium
  - Kind: backend

- [x] `T38` — Toss in the engine and on the scorecard, opening batters and undo on the pad (AC-10 part, AC-96)
  - Files: lib/domain/engine.ts, lib/domain/engine.test.ts, lib/domain/actions.ts, lib/domain/actions.test.ts, components/scoring/Pad.tsx, components/scoring/Scorer.tsx, components/scoring/Scorecard.tsx, e2e/opening.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Depends: T37
