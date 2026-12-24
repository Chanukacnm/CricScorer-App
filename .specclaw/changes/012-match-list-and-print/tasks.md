# Tasks: Match list and printable scorecard

**Change:** 012-match-list-and-print
**Created:** 2026-12-25
**Total Tasks:** 2

## Summary

One PR of about 300 production lines (cap 400). Starts after: 011. Every task carries its own tests.

## Tasks

### Wave 1

- [ ] `T47` — Matches page with status and team filters (AC-21)
  - Files: app/matches/page.tsx, components/matches/MatchList.tsx, app/page.tsx, e2e/matches.spec.ts
  - Estimate: small
  - Kind: frontend
  - Lines: about 130 production lines
  - Context: 35800

- [ ] `T48` — Printable scorecard page, offline copy, and network-off proof in the restart test (AC-22, AC-83, AC-84, AC-95)
  - Files: app/match/print/page.tsx, components/scoring/Scorecard.tsx, app/globals.css, public/sw.js, e2e/print.spec.ts, e2e/offline.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Lines: about 170 production lines
  - Context: 49200
  - Depends: T47

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred
