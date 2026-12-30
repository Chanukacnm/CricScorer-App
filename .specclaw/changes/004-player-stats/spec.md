# Spec: Player career record

**Change:** 004-player-stats
**Created:** 2026-12-24, rewritten 2026-12-30 after the split
**Status:** Verified

## Overview

The player page shows the career record of the player. Filters and the last 10 innings come with 023 (`split-plan.md`). The assumptions in `001-full-cricket-platform/spec.md` apply.

## Requirements

### Functional Requirements

- **FR-23** Player career stats across all completed matches: matches, innings, not outs, runs, balls, highest score, average, strike rate, 50s, 100s, 4s, 6s, ducks; overs, maidens, runs conceded, wickets, best figures, bowling average, economy, strike rate, 3-wicket and 5-wicket hauls; catches, run outs, stumpings.
- **FR-43** How they are counted:
  - A match counts when it was won or tied and the player was in the playing XI, also when they did not bat or bowl. A walk-over and a match in progress do not count. Matches outside a tournament count.
  - An innings counts when the batter came to the crease, also without a ball.
  - An innings of 100 or more is a hundred only; 5 wickets or more is a 5-wicket haul only (the 3-wicket hauls are 3 or 4 wickets).
  - A duck is out for 0. Highest score: runs, then not out. Best bowling: more wickets, then fewer runs.
  - Caught and bowled is a catch of the bowler. A wicket without a stored fielder counts for nobody, and the page says so.
  - A number that cannot be worked out (average without a dismissal, bowling average without a wicket, strike rate without a ball) is "–", never 0.

### Non-Functional Requirements

NFR-1 (offline), NFR-2 (fast), NFR-3 (pure functions), NFR-4 (fail loud) and NFR-6 (accessibility) of 001 apply.

## Acceptance Criteria

- [ ] **AC-31** Career stats for a seeded set of 5 matches match a hand-checked table for every FR-23 column, including not outs, ducks and best figures tie-break (more wickets, then fewer runs) (unit).
- [ ] **AC-137** Fours, maidens, catches, run outs and stumpings of a match go to the right player; caught and bowled goes to the bowler, and a wicket without a fielder to nobody (unit).
- [ ] **AC-138** Only finished matches with the player in the XI count, in and outside a tournament. Undo of the last ball takes the match out. A walk-over does not count. Figures saved by an older version are replayed once (unit).
- [ ] **AC-33 (record part)** The player page shows the career record after a finished match, and says so when there is none (e2e).

**In every change**
- [ ] **AC-40** The record shows with the network off (Playwright offline test).
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** 022 is deployed to Vercel production and checked on the live URL before the first task starts.
- [ ] **AC-58 (SR-16)** Names show as text; no `dangerouslySetInnerHTML`. No sideways scroll at 375 px (e2e).
- [ ] **AC-62 (SR-20)** No new dependency; no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **AC-139 (SR-36)** A finished match of the player that cannot be counted gives no record, and the page names the match (unit + e2e). Details: `security-requirements.md`.

## Edge Cases
- No finished match: the page says so and shows no numbers.
- A player who has not batted, or not bowled: that part says so.
- A player who played for two teams: all matches count.
- Only wides bowled: no legal ball, so no economy.
