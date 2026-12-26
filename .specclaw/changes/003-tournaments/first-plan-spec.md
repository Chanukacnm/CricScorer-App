# First plan of all tournament work (kept for changes 016 to 020)

**Change:** 003-tournaments
**Created:** 2026-12-24
**Status:** Not a spec to build from. Each change in `split-plan.md` takes its requirements from here.

## Overview

Milestone M3. The overview and assumptions in `001-full-cricket-platform/spec.md` apply. FR, AC, SR and task numbers are the same as in the first plan, so old reports stay correct.

## Requirements

### Functional Requirements

- **FR-17** Create a tournament: name, dates, ball type, overs, format (league, knockout, groups + knockout), points for win / tie / no result (defaults 2 / 1 / 1), and team list (2–32 teams).
- **FR-18** Fixtures: auto-generate round-robin fixtures (single or double) using the circle method, and knockout rounds with byes when the team count is not a power of two. Groups + knockout: 2–8 groups, top N per group qualify, then a seeded knockout. Every fixture's date, time, ground and teams stay editable.
- **FR-19** Points table per group: P, W, L, T, NR, Pts, NRR, sorted by points, then NRR, then head-to-head result, then name. NRR = (runs scored ÷ overs faced) − (runs conceded ÷ overs bowled), where a side bowled out counts its full quota of overs; no-result matches are left out of NRR.
- **FR-20** Knockout bracket view; winners move to the next round automatically when a match is completed; the scorer can set the winner by hand for walk-overs.
- **FR-21** Tournament leaderboards: most runs, most wickets, highest individual score, best bowling figures, most sixes, best strike rate (min 30 balls) and best economy (min 6 overs).
- **FR-22** Tournament admins: the creator enters a co-admin's email and gets an invite link to send them; the app shows the same "Invite created" result whether or not that email has an account. Only a signed-in user whose verified email equals the invited email can accept it. The creator can remove co-admins. Co-admins can edit fixtures and score tournament matches; only the creator can delete the tournament or change admins. (Invites need M5 sign-in; before M5 the UI shows "Sign in to invite co-admins".)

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

- [ ] **AC-1 (tournament part)** A tournament made on its screen is still there after a page reload (e2e). The data layer part was done in 001.
- [ ] **AC-20 (tournament part)** A no result or abandoned match counts as NR in the points table (unit).
- [ ] **AC-21 (tournament part)** The Matches list can be filtered by tournament (e2e).
- [ ] **AC-23** Round-robin for n = 2…32 teams gives every pair exactly once (twice for double), no team twice in a round, and a bye each round when n is odd (unit, property test over all n).
- [ ] **AC-24** Knockout for n = 2…32 has ⌈log2 n⌉ rounds and exactly 2^⌈log2 n⌉ − n byes in round 1 (unit).
- [ ] **AC-25** Groups + knockout seeds group winners apart in the knockout (unit).
- [ ] **AC-26** NRR matches worked examples, including a side bowled out in 17.3 of 20 overs (counts 20 overs) and a no-result match (left out) (unit with at least 4 examples checked by hand in the test comments).
- [ ] **AC-27** Points table sorts by points, then NRR, then head-to-head, then name, and uses the tournament's custom points (unit).
- [ ] **AC-28** Completing a knockout match moves the winner into the next round slot; a manual walk-over does the same (unit + e2e).
- [ ] **AC-29** Leaderboards show the right top 5 for a seeded tournament fixture with hand-checked numbers, and apply the minimum balls/overs rules (unit).
- [ ] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** Before the first task of this change starts, M2 (changes 002 and 006 to 013) is deployed to Vercel production and its main flow is checked on the live URL.
- [ ] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [ ] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

## Edge Cases
- A team archived while it has fixtures: kept on old matches, hidden from new pickers.
- Odd team counts and byes in both round robin and knockout; 2-team tournament.
- NRR when a side has faced 0 balls; tie on points and NRR.
