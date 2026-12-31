# Spec: Super over

**Change:** 011-super-over
**Created:** 2026-12-25
**Status:** ✅ Verified

## Overview

Offer a super over when a match is tied, and another one if that is tied too. Part of milestone M2. The assumptions in `001-full-cricket-platform/spec.md` apply. New criteria are numbered from AC-63, so no number is used twice in the project.

## Approach

Innings 3 and 4 are the first super over, 5 and 6 the next. `super_over_start` opens them and sets the match back to live. The same replay code is used with its own limits (6 balls, 2 wickets, 3 batters, 1 bowler). Players from an earlier super over are not blocked; the scorer decides. Design and decisions: `002-match-scoring-v2/design.md`.

Files: `lib/domain/engine.ts`, `lib/domain/engine.test.ts`, `lib/domain/actions.ts`, `lib/domain/actions.test.ts`, `components/scoring/Pad.tsx`, `components/scoring/Board.tsx`, `components/scoring/Scorecard.tsx`, `components/scoring/OversView.tsx`, `components/scoring/MatchMenu.tsx`, `lib/domain/standings.ts`, `lib/domain/leaders.ts`, `lib/db/matchStore.ts`, their tests, `lib/db/pointsTable.test.ts`, `lib/db/knockout.test.ts`, `lib/db/career.test.ts`, `e2e/super-over.spec.ts`

## Requirements

### Functional Requirements

- **FR-13** Super over: when a match is tied and the scorer chooses "Play super over", each side bats one over with up to 3 batters and 1 bowler; repeated super overs are allowed until there is a winner. The result names the super-over winner.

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

- [x] **AC-19** A tied match offers a super over; the super-over winner is the match winner; a tied super over offers another (unit).
- [x] **AC-80** The side that batted second bats first in the super over. A super over innings ends after 6 legal balls, 2 wickets, or when the target is passed (unit).
- [x] **AC-81** Super over runs, balls and wickets are shown apart and do not change the figures of the main innings (unit + e2e).
- [x] **AC-82** Undo works back across the start of a super over, and brings the tie back (unit + e2e).
- [x] **AC-150** The points table counts the winner of the super over as the winner of the match. The net run rate, the leaders and the career use the main innings only (unit).
- [x] **AC-151** In a knockout the winner of the super over goes through without a question. A super over is refused after the next match has started (unit).
- [x] **AC-152** A super over cannot be stopped or reduced; Undo brings the tie back. Penalty runs in a super over count in it only (unit).

**In every change**
- [x] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [x] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [x] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [x] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

**Security**
- [x] **AC-94 (SR-27)** A super over start is refused unless the match, or the last super over, is tied, events for innings 3 or later are refused without that start, and each side is held to 3 batters and 1 bowler from its playing XI, proven by unit tests.

## Edge Cases
- Undo across a super over start.
- The scorer does not want a super over: the match stays a tie.
- The scorer chose who goes through after the tie, and then starts a super over: the choice is gone, and the super over decides.
- A side with 2 players: 1 wicket ends its super over innings.
- A batter retires hurt in a super over: a third batter comes in, never a fourth.
