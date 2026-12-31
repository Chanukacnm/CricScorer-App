# Spec: Retired batters and penalty runs

**Change:** 009-retire-and-penalty
**Created:** 2026-12-25
**Status:** ✅ Verified

## Overview

Add a match menu with Retire batter and Penalty runs, and the engine rules for both. Part of milestone M2. The assumptions in `001-full-cricket-platform/spec.md` apply. New criteria are numbered from AC-63, so no number is used twice in the project.

## Approach

The event kinds `retire` and `penalty` already exist in the schema. One new kind, `innings_end` with an empty payload, is added for the case where only retired hurt batters are left. The database version does not change, because event payloads have no index. The actions are in a new `MatchMenu.tsx`, opened by a More button on the pad. Design and decisions: `design.md`.

Files: `lib/domain/engine.ts`, `lib/domain/engine.test.ts`, `lib/domain/actions.ts`, `lib/domain/actions.test.ts`, `lib/domain/schemas.ts`, `lib/domain/standings.ts`, `lib/domain/standings.test.ts`, `lib/domain/leaders.test.ts`, `lib/db/matchStore.test.ts`, `components/scoring/{MatchMenu,Pad,Scorer,Board,Side,Scorecard,OversView}.tsx`, `e2e/match-menu.spec.ts`

## Requirements

### Functional Requirements

- **FR-11** (part)
  - retired hurt (can return later) and retired out (counts as a wicket);
  - penalty runs (5) to either side.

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

- [x] **AC-14** Retired hurt is not a wicket and the batter can come back; retired out is a wicket (unit).
- [x] **AC-15** Penalty runs add 5 to the chosen side's extras and total without using a ball (unit).
- [x] **AC-14, 15 (menu part)** Retire batter and Penalty runs work from the match menu, show on the scorecard, and can be undone (e2e).
- [x] **AC-76** When a batter is needed and only retired hurt batters are left, the scorer can bring one back or choose End innings. When nobody at all is left, the innings ends by itself (unit).
- [x] **AC-77** Penalty runs to the bowling side go to that side's innings: they start its next innings, or raise the target when it has already batted. Penalty runs that reach the target end the match (unit).
- [x] **AC-143** A retired out batter counts as out in the figures, with no wicket for a bowler; a retired hurt batter is not out. An innings closed with End innings counts its full overs in the net run rate (unit).
- [x] **AC-144** The replay refuses a retirement of a player who is not at the crease, a retired out batter who comes back, and an End innings while another batter can come in (unit).
- [x] **AC-145** Undo names what it removes. While the menu is open, the number keys do not score (e2e).

**In every change**
- [x] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [x] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [x] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [x] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

**Security**
No new requirement for this change. See `security-requirements.md`.

## Edge Cases
- Only retired hurt batters are left: the scorer brings one back or taps End innings (AC-76). Undo opens the innings again.
- Target reached with penalty runs.
- The last pair: one batter retires hurt.
