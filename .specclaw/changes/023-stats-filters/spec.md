# Spec: Filters and last 10 innings

**Change:** 023-stats-filters
**Created:** 2026-12-30
**Status:** Verified

## Overview

The last part of the player statistics (`004-player-stats/split-plan.md`). The assumptions in `001-full-cricket-platform/spec.md` apply. What counts as a match, an innings and a wicket is FR-43 of 004.

## Requirements

### Functional Requirements

- **FR-24** Filters: all matches, one tournament, one team, one ball type.
- **FR-25** Player page shows the career table and the last 10 innings with batting and bowling figures.
- **FR-44** How they work:
  - One filter at a time. "All matches" is chosen first.
  - The list offers only the tournaments, teams and ball types of the finished matches of this player. A tournament has its start date after the name, because a name can come back each year.
  - The team is the one the player played for in that match, not a team they are in now.
  - The filter changes the number of matches, all figures and the last innings.
  - When the chosen filter is no longer in the list (after Undo of its only match), all matches count again.
  - The last innings are the last 10 matches in which the player batted or bowled, one row for each match: the date, the other team, batting and bowling. A match in which they did neither has no row.
  - Newest first, by the time of the first ball that was not undone. The date is the day of that ball.
  - Batting is runs and balls, with "*" for not out. Bowling is wickets/runs and overs.

### Non-Functional Requirements

NFR-1 (offline), NFR-2 (fast), NFR-3 (pure functions), NFR-4 (fail loud) and NFR-6 (accessibility) of 001 apply.

## Acceptance Criteria

- [ ] **AC-32** Filters by tournament, team and ball type change the numbers as expected (unit).
- [ ] **AC-140** The list has only the tournaments, teams and ball types of the finished matches of the player, by the team of each match, also after a tournament was archived. A match outside a tournament is in no tournament filter (unit).
- [ ] **AC-141** The last 10 innings: newest first by the first ball that was not undone, also when the start time of the match says another order; at most 10; no row for a match without batting and bowling; they follow the filter (unit).
- [ ] **AC-33** Player page shows the career table and the last 10 innings (e2e).

**In every change**
- [ ] **AC-40** The filter and the last innings work with the network off (Playwright offline test).
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** 004 is deployed to Vercel production and checked on the live URL before the first task starts.
- [ ] **AC-58 (SR-16)** Names show as text; no `dangerouslySetInnerHTML`. No sideways scroll at 375 px (e2e).
- [ ] **AC-62 (SR-20)** No new dependency; no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **AC-142 (SR-37)** A broken match still gives no record with any filter. A finished match without a ball, without a valid time, or with a team or a tournament that is not stored, is broken (unit). Details: `security-requirements.md`.

## Edge Cases
- No finished match: no list and no table, as before.
- Matches, but never batted or bowled: the page says that there are no innings yet.
- Two matches scored on the same day: the order is by time.
- A match that was scored later than it was played: the date is the day it was scored.
- A match moved from the first version of the app: that version stored no time, so the date is the day of the move.
- The only match of the filter is undone: all matches count. When it ends again, the filter counts again.
