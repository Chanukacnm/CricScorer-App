# Spec: Overs reduction and no result

**Change:** 010-overs-reduction-and-no-result
**Created:** 2026-12-25
**Status:** ✅ Verified

## Overview

Add Reduce overs and End match without a result to the match menu, with the engine rules. The scorer types the revised target. The app does not calculate DLS. Part of milestone M2. The assumptions in `001-full-cricket-platform/spec.md` apply. New criteria are numbered from AC-63, so no number is used twice in the project.

## Approach

`reduce` and `result_override` already exist in the schema. In the 1st innings one new number is used for both innings. In the 2nd it is for that innings only and carries the revised target. All screens and rules read the overs from the innings (`Innings.overs`) and the target from `target(state)`. A no result is stored in `match.result` with its reason and status `abandoned`. Design and decisions: `design.md`.

Files: `lib/domain/engine.ts`, `lib/domain/engine.test.ts`, `lib/domain/actions.ts`, `lib/domain/actions.test.ts`, `lib/domain/schemas.ts`, `lib/domain/schemas.test.ts`, `lib/domain/{standings,leaders,bracket}.ts`, `lib/db/{matchStore,pointsTable,career,knockout}.ts` with their tests, `components/scoring/{OversMenu,MatchMenu,Pad,Board,Scorecard,OversView}.tsx`, `components/matches/MatchCard.tsx`, `components/tournaments/Bracket.tsx`, `app/match/page.tsx`, `e2e/overs-reduction.spec.ts`

## Requirements

### Functional Requirements

- **FR-12** Overs reduction: during the 1st or 2nd innings the scorer can lower the overs of the remaining innings and, in the 2nd innings, enter a revised target. The scorecard shows "Target revised to X from Y overs".
- **FR-14** Match result also supports no result / abandoned, entered by the scorer, with a reason.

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

- [x] **AC-18** Reducing the 2nd innings to 8 overs with revised target 70 ends the match at 70 or at 8 overs and shows the revised-target line (unit).
- [x] **AC-20** No result with reason shows on the result line (unit + e2e). The tournament count is in 003.
- [x] **AC-78** New overs must be less than now and not less than the overs already started in that innings. In the 2nd innings the scorer must choose "Keep target" or type a new one; nothing is assumed (unit + e2e).
- [x] **AC-79** After a reduction the bowler quota, balls left, required rate and result all use the new overs and target. Undo brings the old ones back (unit).
- [x] **AC-146** A stopped match counts as no result in the points table and is left out of the net run rate. The runs and wickets of its players count in the leaders and the career. A match without a ball is not a match in the career (unit).
- [x] **AC-147** After a no result or an abandoned match in a knockout the scorer chooses who goes through, and can choose again until the next match starts (unit + e2e).
- [x] **AC-148** When the overs of the 2nd innings are reduced there, the side that batted first counts the target less 1 over the overs of the other side in the net run rate (unit).
- [x] **AC-149** The menu is there between the innings and before the opening batters, and a match without a ball can be ended (e2e).

**In every change**
- [x] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [x] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [x] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [x] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

**Security**
- [x] **AC-92 (SR-25)** A `reduce` event is refused at save unless it names the current innings (1 or 2), lowers the overs without going below the overs already started, and carries a revised target only in the 2nd innings, as an integer from 1 up to a fixed maximum set in the schema (today it has none), proven by unit tests.
- [x] **AC-93 (SR-26)** A no result or abandoned event with a `winner` is refused (today the schema allows one), and after such an event no further scoring event is accepted until it is undone, proven by unit tests.

## Edge Cases
- Undo after overs reduction.
- Reduction between the innings, before the first ball.
- The revised target is already reached: the match ends.
- New overs equal to the overs already bowled: the innings ends.
- Penalty runs after a revised target.
