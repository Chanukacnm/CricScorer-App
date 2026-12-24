# Spec: Scoring engine v2

**Change:** 002-match-scoring-v2
**Created:** 2026-12-25
**Status:** Approved (2026-12-25), built

## Overview

Write a new engine in `lib/domain/engine.ts` that replays the stored match events with player ids. It gives its figures in the same shape as the old engine, so the screens can move to it in the next PR with small edits. No screen changes here. Part of milestone M2. The assumptions in `001-full-cricket-platform/spec.md` apply. New criteria are numbered from AC-63, so no number is used twice in the project.

## Requirements

### Functional Requirements

- **FR-11** Scoring keeps all current behaviour (runs 0–7, wide, no ball, bye, leg bye, six wicket types, undo, swap strike, change bowler, strike rotation, end of over, bowler quota, innings end, result) and adds:
  - fielder for caught, run out and stumped (stumped fielder defaults to the keeper); caught-and-bowled shortcut;
  - run out on any delivery type including wides and no balls, with the batter at either end;
  - retired hurt (can return later) and retired out (counts as a wicket);
  - penalty runs (5) to either side;
  - boundary flag so a "4" from running is not counted as a four;
  - free hit after a no ball (only run out is allowed on a free hit; shown on the pad);
  - optional one-line commentary per ball.

This change builds the engine part of FR-11 for fielders, run outs and the boundary flag. The pad is in 008. Retirements and penalty runs are in 009. Free hit and commentary are in 008.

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

- [ ] **AC-11** Every existing scoring test in `lib/scoring.test.ts` still passes after moving to player ids (unit).
- [ ] **AC-12** Caught, run out and stumped record the fielder; stumped defaults to the keeper; scorecard dismissal reads `c Fielder b Bowler`, `run out (Fielder)`, `st †Keeper b Bowler`, `c & b Bowler` (unit).
- [ ] **AC-13** Run out on a wide counts the wide and the runs completed; the non-striker can be run out (unit).
- [ ] **AC-16** A "4" without the boundary flag adds 4 runs but no four to the batter's 4s count (unit).
- [ ] **AC-42** (Done, see `m1-live-check.md`.) Before the first task of this change starts, M1 (change 001) is deployed to Vercel production and its main flow is checked on the live URL.
- [ ] **AC-63** For the sample match, a completed match, a match with every extra and wicket type, and 200 random matches, the old and the new engine give the same total, wickets, overs, extras, batting, bowling, fall of wickets, crease and result (unit).
- [ ] **AC-64** A stored match that breaks a newer scoring rule (example: bowled on a free hit, scored in M1) still opens with its old figures. Rules are checked only when a new action is made. An unknown player id or event order that cannot be scored throws an error that names the match and event (unit).
- [ ] **AC-65** Undo removes the last action (ball, or later kinds) together with the batter, bowler and swap choices made after it, also across the innings break (unit).
- [ ] **AC-66** Replaying 700 events takes under 100 ms, median of 5 runs (unit, NFR-2).

**In every change**
- [ ] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [ ] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **AC-88 (SR-21)** When an event cannot be applied (a player outside the needed playing XI, a player in the wrong state such as retiring a batter who is not at the crease or bringing in one who is out, an innings that is not open, or a ball after the innings or match ended), the replay throws a named error with the match id and event `seq` and returns no figures, proven by one unit test for each case.

## Edge Cases
- Last wicket falls on a no ball run out; innings ends mid-over.
- Target reached on a wide or a no ball.
- Undo across an innings break.
