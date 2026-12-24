# Tasks: New match setup with playing XI and toss

**Change:** 007-match-setup
**Created:** 2026-12-25
**Total Tasks:** 2

## Summary

One PR of about 390 production lines (cap 400). Starts after: 006. Every task carries its own tests.

## Tasks

### Wave 1

- [ ] `T37` — Setup steps 1 and 2: teams, details, save for later, playing XI, captain, keeper; new team and player inside the setup (AC-9, AC-70, AC-71, AC-72, AC-73, AC-90)
  - Files: app/match/page.tsx, components/match-setup/Wizard.tsx, components/match-setup/TeamStep.tsx, components/match-setup/XiStep.tsx, components/Setup.tsx, lib/db/repo.ts, lib/db/repo.test.ts, e2e/match-setup.spec.ts, e2e/match-form.spec.ts
  - Estimate: large
  - Kind: frontend
  - Lines: about 290 production lines
  - Context: 47400

- [ ] `T38` — Toss step, start of the match, toss line on the scorecard (AC-10)
  - Files: components/match-setup/TossStep.tsx, components/match-setup/Wizard.tsx, lib/db/matchStore.ts, lib/domain/engine.ts, lib/domain/engine.test.ts, components/scoring/Scorecard.tsx, e2e/match-setup.spec.ts, e2e/helpers.ts, e2e/offline.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Lines: about 100 production lines
  - Context: 38000
  - Depends: T37

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
