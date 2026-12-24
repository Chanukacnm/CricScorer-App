# Tasks: Match scoring v2

**Change:** 002-match-scoring-v2
**Created:** 2026-12-24
**Total Tasks:** 7

## Summary

First plan, moved from 001. The first task needs change 001 to be merged and deployed. `/specclaw:plan` must split this list into smaller PRs before the build.

## Tasks

### Wave 1

- [ ] `T10` — Engine v2 core: id-based events, fielders, run out at either end on any delivery, boundary flag (AC-11, AC-12, AC-13, AC-16)
  - Files: lib/domain/scoring.ts, lib/domain/scoring.test.ts, lib/domain/types.ts, lib/domain/schemas.ts, lib/db/legacy.ts
  - Estimate: large
  - Kind: backend
  - Context: 56000

- [ ] `T11` — Engine v2 events: retired hurt/out, penalty runs, free hit, commentary (AC-14, AC-15, AC-17)
  - Files: lib/domain/scoring.ts, lib/domain/scoring.test.ts, lib/domain/schemas.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T10

- [ ] `T12` — Engine v2 match flow: overs reduction with revised target, super over, no result/abandoned (AC-18, AC-19, AC-20)
  - Files: lib/domain/scoring.ts, lib/domain/scoring.test.ts, lib/domain/result.ts, lib/domain/result.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T11

- [ ] `T13` — New match wizard: teams, overs, ball type, ground, date, playing XI, captain, keeper, toss (AC-9, AC-10)
  - Files: app/match/new/page.tsx, components/match-setup/Wizard.tsx, components/match-setup/TeamStep.tsx, components/match-setup/XiStep.tsx, components/match-setup/TossStep.tsx, e2e/match-setup.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T10

- [ ] `T14` — Scoring screen v2 pad: wicket panel with fielders, run out on extras, boundary toggle, free-hit pad, commentary (AC-12, AC-13, AC-16, AC-17 e2e)
  - Files: app/match/page.tsx, components/scoring/Scorer.tsx, components/scoring/Pad.tsx, components/scoring/WicketPanel.tsx, components/scoring/Board.tsx, e2e/scoring-pad.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T11, T13

- [ ] `T15` — Scoring screen v2 menu: retire, penalty, reduce overs, super over, result override, scorecard lines (AC-14, AC-15, AC-18, AC-19, AC-20 e2e)
  - Files: components/scoring/MatchMenu.tsx, components/scoring/Scorer.tsx, components/scoring/Scorecard.tsx, e2e/scoring-menu.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T12, T14

- [ ] `T16` — Matches list with filters, printable scorecard, remove old Scorer/Setup; deploy M2 (AC-21, AC-22, AC-42)
  - Files: app/matches/page.tsx, app/match/print/page.tsx, components/matches/MatchList.tsx, components/scoring/PrintScorecard.tsx, components/Scorer.tsx, components/Setup.tsx, lib/scoring.ts, lib/scoring.test.ts, e2e/matches.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 58000
  - Depends: T15
  - Notes: old files are deleted, not edited, so the diff is mostly new list and print code.

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
