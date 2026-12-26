# Spec: Match setup, save path and toss

**Change:** 007-match-setup
**Created:** 2026-12-25
**Status:** Verified

## Overview

The part of the new match setup without screens: the rules of the save, the toss in the engine, the checks of the setup steps, and choosing the opening batters on the pad. The screens are in `014-match-setup-screens`. Split from 007 on 2026-12-26, by the rule in `002-match-scoring-v2/design.md` (Risks): both parts together are about 520 changed lines, over the 400-line cap. The assumptions in `001-full-cricket-platform/spec.md` apply.

## Approach

See `design.md`.

Files: `lib/db/repo.ts`, `lib/db/matchStore.ts`, `lib/db/matchStore.test.ts`, `lib/db/legacy.ts`, `lib/db/legacy.test.ts`, `lib/domain/engine.ts`, `lib/domain/engine.test.ts`, `lib/domain/actions.ts`, `lib/domain/actions.test.ts`, `components/match-setup/draft.ts`, `components/match-setup/draft.test.ts`, `components/scoring/Pad.tsx`, `components/scoring/Scorer.tsx`, `components/scoring/Scorecard.tsx`, `e2e/opening.spec.ts`

## Requirements

### Functional Requirements

- **FR-8** New match wizard: pick two different teams (or create one inline), overs per innings (1–50), balls per over (6, or 5 for some formats is out of scope: fixed at 6), ball type (tennis, leather, other), ground and date/time. (The tournament fixture link is in 003.)
- **FR-9** Playing XI: choose 2–15 players per side from the squad (or add a new player inline), and mark one captain and one wicket-keeper per side.
- **FR-10** Toss: winner and decision (bat or bowl); this decides who bats first. The toss result shows on the scorecard.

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

- [ ] **AC-10** (part) Toss winner choosing to bowl makes the other team bat first; the toss line is in the scorecard and its text copy (unit). The browser test is in 014.
- [ ] **AC-9, AC-70** (part) The step checks refuse the same team twice, overs outside 1–50, fewer than 2 players per side, and a missing captain or keeper; a match can be stored as `scheduled` and started later, once (unit).
- [ ] **AC-96** The scorer chooses the opening batters of the 2nd innings. Before the first ball of the match, Undo takes back the last choice (unit + e2e).

**In every change**
- [ ] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [ ] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **AC-90 (SR-23)** The write path in `lib/db/repo.ts`, not only the form, refuses a match with the same team on both sides, a player twice in one XI or in both XIs, a captain or keeper outside their own XI, or a toss winner that is neither team, proven by a unit test for each (values not yet chosen on a `scheduled` match stay allowed).

## Edge Cases
- A match made without a toss: no toss line, and the first batter cannot be undone, because that choice says which team bats first.
- A row stored by M1 with one player on both sides: it can still be finished.
- Undo before the first ball of the 2nd innings takes back the last ball of the 1st, as before.
