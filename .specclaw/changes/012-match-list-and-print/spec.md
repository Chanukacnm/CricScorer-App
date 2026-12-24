# Spec: Match list and printable scorecard

**Change:** 012-match-list-and-print
**Created:** 2026-12-25
**Status:** 🟡 Draft

## Overview

Build the Matches page with filters, and a printable scorecard page. Part of milestone M2. The assumptions in `001-full-cricket-platform/spec.md` apply. New criteria are numbered from AC-63, so no number is used twice in the project.

## Approach

The Matches page reads `listMatches` with its filter. The print page is a new static page `/match/print`, added to `ROUTES` in `public/sw.js`, and uses the engine figures and a print style. It does not start the print dialog by itself. Design and decisions: `002-match-scoring-v2/design.md`.

Files: `app/matches/page.tsx`, `components/matches/MatchList.tsx`, `app/page.tsx`, `e2e/matches.spec.ts`, `app/match/print/page.tsx`, `components/scoring/Scorecard.tsx`, `app/globals.css`, `public/sw.js`, `e2e/print.spec.ts`, `e2e/offline.spec.ts`

## Requirements

### Functional Requirements

- **FR-15** Match list: in progress, upcoming and completed, filterable by team (the tournament filter is in 003); resume scoring any in-progress match on the device that owns it.
- **FR-16** Shareable scorecard: copy as text (existing) and a full-page printable scorecard view.

### Non-Functional Requirements
- **NFR-1 Offline:** after one online visit, every route opens and every M1–M4 feature works with the network off, including after a browser restart. Verified by an automated offline test.
- **NFR-2 Performance:** scoring a ball updates the screen in under 100 ms on a mid-range phone for a 50-over match (≈ 700 events). Points table and stats for a 32-team tournament compute in under 500 ms.
- **NFR-3 Correctness:** scoring, NRR, fixture generation and stats are pure TypeScript functions in `lib/` with unit tests; no number shown to the user is computed anywhere else.
- **NFR-4 Fail loud:** a missing field needed for a score, result or stat throws a named error and shows an error banner. No silent defaults for runs, wickets, overs, points or results.
- **NFR-5 Data safety:** no data loss across app updates: IndexedDB schema versions migrate forward; the old `localStorage` match is kept until its move succeeds.
- **NFR-6 Accessibility:** 44 px touch targets, visible focus, labels on all inputs, works at 360 px width and in light and dark mode.
- **NFR-7 Security:** see `security-requirements.md` in this folder. The SRs that apply to this change are acceptance criteria below.
- **NFR-8 Hosting:** Next.js on Vercel. Pages stay static (prerendered) so they work offline. Sign-in, sign-out, sync and invites go through Next.js route handlers under `app/api/` that read the user's session from `httpOnly` cookies (`@supabase/ssr`) and act as that user, so Row Level Security applies to every query. The app needs no Supabase service-role key at all. Public live pages call a share-id database function with the anon key.

## Acceptance Criteria

- [ ] **AC-21** Matches list filters by status and team (the tournament filter is in 003); an in-progress match resumes at the same ball (e2e).
- [ ] **AC-22** Printable scorecard page shows both innings, extras, fall of wickets, bowling, toss and result (e2e).
- [ ] **AC-83** The print page opens offline, prints in black on white with no menus or buttons, and an unknown match id shows "Match not found" (e2e).
- [ ] **AC-95** A ground, team name or result reason with HTML characters shows as plain text on both pages, and `/match/print` follows the service worker rules (SR-15, SR-16) (e2e).
- [ ] **AC-84** The offline restart test also proves that the network is off for the service worker (open issue 1 of the 001 verify report).

**In every change**
- [ ] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [ ] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

**Security**
No new requirement for this change. See `security-requirements.md`.

## Edge Cases
- A scheduled match with no playing XI yet: it is listed, and its print page says that it has not started.
- No match fits the filter: the page says so.
