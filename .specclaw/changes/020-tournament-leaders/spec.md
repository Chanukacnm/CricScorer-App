# Spec: Tournament leaders

**Change:** 020-tournament-leaders
**Created:** 2026-12-30
**Status:** Approved

## Overview

The tournament page shows the best players of the tournament. The assumptions in `001-full-cricket-platform/spec.md` apply.

## Requirements

### Functional Requirements

- **FR-21** Tournament leaderboards: most runs, most wickets, highest individual score, best bowling figures, most sixes, best strike rate (min 30 balls) and best economy (min 6 overs).
- **FR-41** Each list has one row for each player, with the best five players. Every finished match counts, also a knockout match. A match in progress and a walk-over do not count.
- **FR-42** The order of players with the same main figure:

| List | Order |
|---|---|
| Most runs | runs, then fewer balls |
| Most wickets | wickets, then fewer runs given |
| Highest score | runs, then not out, then fewer balls |
| Best bowling | wickets, then fewer runs, then fewer balls |
| Most sixes | sixes, then fewer balls |
| Best strike rate | strike rate, then more runs |
| Best economy | economy, then more wickets |

Players who are equal in all of these share the same place, in the order of their names. When a player outside the five is equal to number five, the page says how many there are.

### Non-Functional Requirements

NFR-1 (offline), NFR-2 (under 500 ms for 32 teams), NFR-3 (pure functions), NFR-4 (fail loud) and NFR-6 (accessibility) of 001 apply.

## Acceptance Criteria

- [ ] **AC-29** The seven lists show the right top 5 for a fixture with numbers checked by hand, and apply the minimum balls and overs: 29 balls are not enough and 30 are, 35 balls bowled are not enough and 36 are (unit).
- [ ] **AC-131** Players who are equal share a place. Equal players who are left out after the fifth are counted (unit).
- [ ] **AC-132** Wides, no balls, byes, leg byes and run outs go to the right player: the figures are the same as on the scorecard (unit).
- [ ] **AC-133** The lists count finished matches of every stage. Undo of the last ball takes the match out. A renamed player shows the new name (unit).
- [ ] **AC-135** Finished matches with no saved figures, or old ones, are replayed once and their figures are stored. A broken match does not stop the others (unit).
- [ ] **AC-134** The page shows the lists for a league and for a knockout. A list with nobody in it says so. Names link to the player (e2e).

**In every change**
- [ ] **AC-40** The leaders show with the network off (Playwright offline test).
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** 019 is deployed to Vercel production and checked on the live URL before the first task starts.
- [ ] **AC-58 (SR-16)** Player and team names show as text; no `dangerouslySetInnerHTML`. No sideways scroll at 375 px with a team name of 40 letters (e2e).
- [ ] **AC-62 (SR-20)** No new dependency; no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **SR-35** A finished match that cannot be counted gives no lists, and the page names it (unit + e2e). Details: `security-requirements.md`.

## Edge Cases
- No played match, or only walk-overs: the page says that the leaders start after the first finished match.
- A player who plays for two teams in one tournament: one row, with both teams.
- An archived player: the name shows without a link.
- A short tournament: nobody has faced 30 balls. The list says so.
- A bowler with only wides: no legal ball, so no economy.
- A player with 0 runs, 0 wickets or 0 sixes is not in that list.
