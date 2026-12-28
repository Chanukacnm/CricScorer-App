# Spec: Points table

**Change:** 017-points-table
**Created:** 2026-12-29
**Status:** Verified

## Overview

The user sees who leads the league. The assumptions in `001-full-cricket-platform/spec.md` apply.

## Requirements

### Functional Requirements

- **FR-19** Points table: P, W, L, T, NR, Pts, NRR, sorted by points, then NRR, then head-to-head result, then name. NRR = (runs scored ÷ overs faced) − (runs conceded ÷ overs bowled), where a side bowled out counts its full quota of overs; no-result matches are left out of NRR.
- **FR-36** When the record of a finished match is broken, the page shows an error that names the match, and no table. The match is never left out silently.

### Non-Functional Requirements

NFR-1 (offline), NFR-2 (a table for 32 teams computes in under 500 ms), NFR-3 (pure functions), NFR-4 (fail loud) and NFR-6 (accessibility) of 001 apply.

## Acceptance Criteria

- [ ] **AC-20 (tournament part)** A no result or abandoned match counts as NR in the points table (unit).
- [ ] **AC-26** NRR matches worked examples, including a side bowled out in 17.3 of 20 overs (counts 20 overs) and a no-result match (left out) (unit with at least 4 examples checked by hand in the test comments).
- [ ] **AC-27** Points table sorts by points, then NRR, then head-to-head, then name, and uses the tournament's custom points (unit).
- [ ] **AC-113** After a match is finished, the tournament page shows the table with the right figures. After Undo of the last ball the match no longer counts. Before the first finished match, a line explains when the table starts (e2e).
- [ ] **AC-114** With a broken record of a finished match (damage to the balls after the last ball is not seen here, see SR-31), the page names the match with a link and shows no table. The rest of the page still works (unit + e2e).
- [ ] **AC-115** The table fits a 375 px screen without the page scrolling sideways, with team names of 40 letters (e2e).

**In every change**
- [ ] **AC-40** With the network off after one online visit, the table shows (Playwright offline test).
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** 016 is deployed to Vercel production and checked on the live URL before the first task starts.
- [ ] **AC-58 (SR-16)** Team names show as text; no `dangerouslySetInnerHTML`.
- [ ] **AC-62 (SR-20)** No new dependency; no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **SR-31** A won or tied match is counted only from a replay of its balls that gives its stored result; the replay of the last ball is saved for this (unit). Details: `security-requirements.md`.

## Edge Cases
- A match that finished before this change has no saved figures: its balls are replayed.
- A side won without facing a legal ball (first ball a wide): with no other match it has no NRR. The table shows a dash, and it sorts as 0.
- Three or more teams level on points and NRR: head-to-head counts the wins in the matches between only these teams.
- Two teams played twice and won one each: level, so the name decides.
- A side bowled out on the last ball of its overs: the same full overs.
- A team was renamed after the match: the match still counts.
- An archived team stays in the table.
- In a level group of 3 or more, teams with the same number of wins in the group go by name, even if one beat the other.
