# Spec: Fielders, free hit and ball details

**Change:** 008-wicket-and-ball-details
**Created:** 2026-12-25
**Status:** 🟡 Draft

## Overview

**2026-12-30:** the wicket panel with fielders (AC-12, AC-13, AC-74, and AC-91 without the free hit) moved to `022-fielders`. The free hit, the boundary switch and the note stay here.

Add these to the scoring pad: a wicket panel with fielder choice, a boundary switch, free hits and an optional note for each ball. Part of milestone M2. The assumptions in `001-full-cricket-platform/spec.md` apply. New criteria are numbered from AC-63, so no number is used twice in the project.

## Approach

The free hit is worked out from the events (a no ball, then no legal ball yet), so it is not stored. The engine refuses other wickets on a free hit only when a ball is added. The wicket panel moves out of `Pad.tsx` into its own file. The note is typed before the ball is tapped, because saved balls are never edited. Design and decisions: `002-match-scoring-v2/design.md`.

Files: `components/scoring/WicketPanel.tsx`, `components/scoring/Pad.tsx`, `components/scoring/Scorer.tsx`, `components/scoring/Scorecard.tsx`, `lib/domain/actions.ts`, `lib/domain/actions.test.ts`, `lib/db/matchStore.ts`, `e2e/wicket.spec.ts`, `lib/domain/engine.ts`, `components/scoring/Side.tsx`, `e2e/ball-details.spec.ts`

## Requirements

### Functional Requirements

- **FR-11** (part) On the scoring pad:
  - fielder for caught, run out and stumped (stumped fielder defaults to the keeper); caught-and-bowled shortcut;
  - run out on any delivery type including wides and no balls, with the batter at either end;
  - boundary flag so a "4" from running is not counted as a four;
  - free hit after a no ball (only run out is allowed on a free hit; shown on the pad);
  - optional one-line commentary per ball.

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

- [ ] **AC-12 (pad part)** The wicket panel records the fielder for caught, run out and stumped, offers the keeper first for stumped, and has caught and bowled. The scorecard shows the four texts of AC-12 (e2e).
- [ ] **AC-13 (pad part)** A run out of the non-striker on a wide after one completed run gives the right total, extras and batters (e2e).
- [ ] **AC-16 (pad part)** With "All run, no boundary" on, a 4 adds 4 runs and no four (e2e).
- [ ] **AC-17** After a no ball the next legal delivery is marked free hit; on it only run out is offered (unit + e2e).
- [ ] **AC-74** A fielder is never guessed. For caught and run out the scorer must choose a fielder or "Not recorded" (e2e).
- [ ] **AC-75** A note of up to 140 characters is saved with the ball and shown in Ball by ball as plain text. A longer note is refused by the input (unit + e2e).

**In every change**
- [ ] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [ ] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **AC-91 (SR-24)** A new ball is refused at save, not only hidden on the pad, when the fielder is outside the bowling XI or given for a dismissal that has none, the player out is neither batter at the crease (or is the non-striker for anything but run out), or the dismissal is not allowed on that delivery (wide: run out, stumped or hit wicket only; no ball or free hit: run out only), or runs are given with a dismissal other than run out, proven by unit tests, while balls stored before this change still replay.

## Edge Cases
- A wide or another no ball on a free hit: the free hit stays for the next ball.
- A no ball as the last delivery before an undo: undo also removes the free hit.
- A match with no keeper stored (made before 007): stumped asks for a fielder.
