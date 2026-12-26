# Spec: Scoring screen on the new engine

**Change:** 006-scorer-on-new-engine
**Created:** 2026-12-25
**Status:** Verified

## Overview

Move the scoring screens and the save code to the new engine. Each tap saves only its own events. The user sees no new feature, and every existing browser test must pass unchanged. Part of milestone M2. The assumptions in `001-full-cricket-platform/spec.md` apply. New criteria are numbered from AC-63, so no number is used twice in the project.

## Approach

`lib/db/matchStore.ts` gives `loadMatch(id)` (setup, events, version in one read) and `saveAction(id, version, change)`, where a change is "add these events" or "undo from this event". Both run in one Dexie transaction and keep the version check and `StaleMatchError` of today. `MatchSaver` keeps its queue and passes changes, not whole matches. The engine gives the same shape as the old one, so Board, Side, Scorecard and Overs change little more than their imports. The old save code stays in the repo, unused, until 013. Design and decisions: `002-match-scoring-v2/design.md`.

Files: `lib/db/matchStore.ts`, `lib/db/matchStore.test.ts`, `lib/db/matchSaver.ts`, `lib/db/matchSaver.test.ts`, `lib/db/repo.ts`, `app/match/page.tsx`, `components/scoring/Scorer.tsx`, `components/scoring/Pad.tsx`, `components/scoring/Board.tsx`, `components/scoring/Side.tsx`, `components/scoring/Scorecard.tsx`, `components/scoring/OversView.tsx`, `components/scoring/Chip.tsx`, `e2e/m1-data.spec.ts`

## Requirements

### Functional Requirements

- **FR-11** (part) Scoring keeps all current behaviour (runs 0–7, wide, no ball, bye, leg bye, six wicket types, undo, swap strike, change bowler, strike rotation, end of over, bowler quota, innings end, result) on the new engine.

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

- [ ] **AC-67** Every browser test that exists before this change passes with no change to its steps or expected values, including saving, two tabs and offline (e2e).
- [ ] **AC-68** One tap adds only the new events of that action, and undo only marks that action's events as deleted. A failed save changes nothing. A save made from an old state of the match is refused with the same message as today (unit).
- [ ] **AC-69** A half-played match saved by the live M1 version opens with the same score and can be scored to the end (e2e, from a stored copy of M1 data).

**In every change**
- [ ] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [ ] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **AC-89 (SR-22)** A save or undo made from a stale screen (another tab saved after it was read) writes no event, match or outbox row, a failed action leaves none of its rows behind, and only an explicit undo sets `deletedAt` on events, and then only on those of the last action, proven by tests.

## Edge Cases
- Two quick taps before the first save ends: both are saved, in order.
- The app is closed during a save: the match opens at the last saved ball.
