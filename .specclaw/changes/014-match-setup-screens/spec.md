# Spec: Match setup screens

**Change:** 014-match-setup-screens
**Created:** 2026-12-26
**Status:** Verified

## Overview

Replace the form with three steps: teams and details, playing XI, toss. A match can be saved for later and continued on match day. Part of milestone M2. The assumptions in `001-full-cricket-platform/spec.md` apply. New criteria are numbered from AC-63, so no number is used twice in the project.

## Approach

`Setup.tsx` is replaced by `components/match-setup/`. The address stays `/match?new=1`, not `/match/new` as in the first design: no new page for the offline copy. Step 1 can store the match as `scheduled`; Start stores XI, captain, keeper and toss and sets `live` in one transaction. The toss decides who bats first; opening batters and bowler are then chosen on the pad. All checks use the zod schemas, so the form never accepts what the save refuses. Design and decisions: `002-match-scoring-v2/design.md`.

Files: `app/match/page.tsx`, `app/page.tsx`, `app/globals.css`, `components/Setup.tsx` (deleted), `vitest.config.ts`, `components/match-setup/draft.ts`, `components/match-setup/draft.test.ts`, `components/match-setup/Wizard.tsx`, `TeamStep.tsx`, `XiStep.tsx`, `TossStep.tsx`, `e2e/helpers.ts`, `e2e/match-setup.spec.ts`, `e2e/match-form.spec.ts`, `e2e/offline.spec.ts`, `e2e/opening.spec.ts`, `e2e/shell.spec.ts`, `e2e/security-headers.spec.ts`

Split from 007 on 2026-12-26, by the rule in `002-match-scoring-v2/design.md` (Risks): both parts together are about 520 changed lines, over the 400-line cap.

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

- [ ] **AC-9** New match wizard refuses the same team twice, overs outside 1–50, fewer than 2 players per side, and a missing captain or keeper (e2e).
- [ ] **AC-10** Toss winner choosing to bowl makes the other team bat first; the scorecard shows the toss line (unit + e2e).
- [ ] **AC-70** "Save for later" after the first step stores the match as `scheduled`. Opening it continues at the playing XI step with the same teams and details (e2e).
- [ ] **AC-71** A new team and a new player can be made inside the setup and are used in the match at once. They are also on the Teams and Players pages (e2e).
- [ ] **AC-72** A player chosen for one side cannot be chosen for the other side. Archived teams and players are not offered (e2e).
- [ ] **AC-73** Going back a step or an error keeps everything the user typed (e2e).

**In every change**
- [ ] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [ ] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **SR-23** still holds: the screens save only through `saveSetup` (AC-90, proven in 007).

## Edge Cases
- A player in both playing XIs by mistake: refused in the wizard.
- A team with fewer than 2 players in its squad: the XI step says so and offers New player.
- An older match with no toss: the scorecard shows no toss line.
- A fast double tap on Start or Save for later makes one match.
- Two tabs on the same saved match: the last Save for later wins; a match that was started is never overwritten.
- A team or player archived after the match was saved: Start checks all steps again and opens the step with the problem.
- Changing a team clears the toss.
- Save for later needs two different teams and at most 15 players a side; nothing else.
