# Tasks: Fielders on wickets

**Change:** 022-fielders
**Created:** 2026-12-30
**Total Tasks:** 2

## Summary

One PR of about 200 changed lines (cap 400). Starts after: 020.

## Tasks

### Wave 1

- [x] `T69` — Wicket rules, checked for the action and at save (AC-74, AC-91, AC-136, SR-24)
  - Files: lib/domain/actions.ts, lib/domain/actions.test.ts, lib/domain/engine.test.ts, lib/db/matchStore.ts, lib/db/matchStore.test.ts
  - Estimate: small
  - Kind: backend

- [ ] `T39` — Wicket panel with fielders and caught and bowled (AC-12, AC-13, AC-40, AC-58, AC-74, AC-136)
  - Files: components/scoring/WicketPanel.tsx, components/scoring/Pad.tsx, components/scoring/Scorer.tsx, e2e/wicket.spec.ts
  - Estimate: small
  - Kind: frontend
  - Depends: T69
