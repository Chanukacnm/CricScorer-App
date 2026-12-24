# Spec: Match scoring v2

**Change:** 002-match-scoring-v2
**Created:** 2026-12-24
**Status:** 🟡 Draft, moved from 001. Run `/specclaw:plan` before the build.

## Overview

Milestone M2. The overview and assumptions in `001-full-cricket-platform/spec.md` apply. FR, AC, SR and task numbers are the same as in the first plan, so old reports stay correct.

## Requirements

### Functional Requirements

- **FR-8** New match wizard: pick two different teams (or create one inline), overs per innings (1–50), balls per over (6, or 5 for some formats is out of scope: fixed at 6), ball type (tennis, leather, other), ground and date/time. Optional tournament fixture link.
- **FR-9** Playing XI: choose 2–15 players per side from the squad (or add a new player inline), and mark one captain and one wicket-keeper per side.
- **FR-10** Toss: winner and decision (bat or bowl); this decides who bats first. The toss result shows on the scorecard.
- **FR-11** Scoring keeps all current behaviour (runs 0–7, wide, no ball, bye, leg bye, six wicket types, undo, swap strike, change bowler, strike rotation, end of over, bowler quota, innings end, result) and adds:
  - fielder for caught, run out and stumped (stumped fielder defaults to the keeper); caught-and-bowled shortcut;
  - run out on any delivery type including wides and no balls, with the batter at either end;
  - retired hurt (can return later) and retired out (counts as a wicket);
  - penalty runs (5) to either side;
  - boundary flag so a "4" from running is not counted as a four;
  - free hit after a no ball (only run out is allowed on a free hit; shown on the pad);
  - optional one-line commentary per ball.
- **FR-12** Overs reduction: during the 1st or 2nd innings the scorer can lower the overs of the remaining innings and, in the 2nd innings, enter a revised target. The scorecard shows "Target revised to X from Y overs".
- **FR-13** Super over: when a match is tied and the scorer chooses "Play super over", each side bats one over with up to 3 batters and 1 bowler; repeated super overs are allowed until there is a winner. The result names the super-over winner.
- **FR-14** Match result also supports no result / abandoned, entered by the scorer, with a reason.
- **FR-15** Match list: in progress, upcoming and completed, filterable by team and tournament; resume scoring any in-progress match on the device that owns it.
- **FR-16** Shareable scorecard: copy as text (existing) and a full-page printable scorecard view.

### Non-Functional Requirements
- **NFR-1 Offline:** after one online visit, every route opens and every M1–M4 feature works with the network off, including after a browser restart. Verified by an automated offline test.
- **NFR-2 Performance:** scoring a ball updates the screen in under 100 ms on a mid-range phone for a 50-over match (≈ 700 events). Points table and stats for a 32-team tournament compute in under 500 ms.
- **NFR-3 Correctness:** scoring, NRR, fixture generation and stats are pure TypeScript functions in `lib/` with unit tests; no number shown to the user is computed anywhere else.
- **NFR-4 Fail loud:** a missing field needed for a score, result or stat throws a named error and shows an error banner. No silent defaults for runs, wickets, overs, points or results.
- **NFR-5 Data safety:** no data loss across app updates: IndexedDB schema versions migrate forward; the old `localStorage` match is kept until its move succeeds.
- **NFR-6 Accessibility:** 44 px touch targets, visible focus, labels on all inputs, works at 360 px width and in light and dark mode.
- **NFR-7 Security:** see `security-requirements.md` in 005-online-sync. The SRs that apply to this change are acceptance criteria below.
- **NFR-8 Hosting:** Next.js on Vercel. Pages stay static (prerendered) so they work offline. Sign-in, sign-out, sync and invites go through Next.js route handlers under `app/api/` that read the user's session from `httpOnly` cookies (`@supabase/ssr`) and act as that user, so Row Level Security applies to every query. The app needs no Supabase service-role key at all. Public live pages call a share-id database function with the anon key.

## Acceptance Criteria

- [ ] **AC-9** New match wizard refuses the same team twice, overs outside 1–50, fewer than 2 players per side, and a missing captain or keeper (e2e).
- [ ] **AC-10** Toss winner choosing to bowl makes the other team bat first; the scorecard shows the toss line (unit + e2e).
- [ ] **AC-11** Every existing scoring test in `lib/scoring.test.ts` still passes after moving to player ids (unit).
- [ ] **AC-12** Caught, run out and stumped record the fielder; stumped defaults to the keeper; scorecard dismissal reads `c Fielder b Bowler`, `run out (Fielder)`, `st †Keeper b Bowler`, `c & b Bowler` (unit).
- [ ] **AC-13** Run out on a wide counts the wide and the runs completed; the non-striker can be run out (unit).
- [ ] **AC-14** Retired hurt is not a wicket and the batter can come back; retired out is a wicket (unit).
- [ ] **AC-15** Penalty runs add 5 to the chosen side's extras and total without using a ball (unit).
- [ ] **AC-16** A "4" without the boundary flag adds 4 runs but no four to the batter's 4s count (unit).
- [ ] **AC-17** After a no ball the next legal delivery is marked free hit; on it only run out is offered (unit + e2e).
- [ ] **AC-18** Reducing the 2nd innings to 8 overs with revised target 70 ends the match at 70 or at 8 overs and shows the revised-target line (unit).
- [ ] **AC-19** A tied match offers a super over; the super-over winner is the match winner; a tied super over offers another (unit).
- [ ] **AC-20** No result with reason shows on the result line and counts as NR in tournaments (unit).
- [ ] **AC-21** Matches list filters by status, team and tournament; an in-progress match resumes at the same ball (e2e).
- [ ] **AC-22** Printable scorecard page shows both innings, extras, fall of wickets, bowling, toss and result (e2e).
- [ ] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** Before the first task of this change starts, M1 (change 001) is deployed to Vercel production and its main flow is checked on the live URL.
- [ ] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [ ] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

## Edge Cases
- Last wicket falls on a no ball run out; innings ends mid-over.
- Target reached on a wide or a no ball, or with penalty runs.
- All batters retired hurt with no one left: innings ends; a returning batter can resume if the scorer undoes.
- Undo across an innings break, across a super over start, and after overs reduction.
- A player in both playing XIs by mistake: refused in the wizard.
