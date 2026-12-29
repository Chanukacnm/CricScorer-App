# Split plan: Tournaments

**Created:** 2026-12-26
**Status:** ✅ Approved by the user on 2026-12-26, with the names box (015).

Tournaments are too big for one PR (cap: 400 changed lines, tests not counted). This plan splits them into small changes, one PR each. Each one is deployed and checked on the live site before the next starts. The line counts are guesses. If a change grows over the cap, it is split again.

| Order | Change | What the user can do after it | Requirements | Guess (lines) |
|---|---|---|---|---|
| 1 | 015-add-many-players | Paste or type many names at once on a team page and in the match setup | new, suggested | 150 |
| 2 | 003-tournaments | Create, edit and list a league tournament with its teams | FR-17 (league), AC-1 | 350 |
| 3 | 016-league-fixtures | Make all league fixtures with one tap, change date, ground and teams, start a fixture as a match | FR-18 (league), AC-23 | 380 |
| 4 | 017-points-table | See the points table with net run rate | FR-19, AC-20, AC-26, AC-27 | 300 |
| 5 | 018-knockout | Run a knockout: byes, bracket, winners move on, walk-over | FR-18, FR-20, AC-24, AC-28 | 390 |
| 5b | 021-swap-draw | Swap two teams in the draw before the first match starts (split from 018 on 2026-12-29, size cap) | FR-18 | 60 |
| 6 | 019-groups-and-knockout | Run 2 to 8 groups, then a seeded knockout | FR-18, AC-25 | 250 |
| 7 | 020-tournament-leaders | See most runs, most wickets, best figures and the other lists | FR-21, AC-29 | 300 |

AC-40 (offline), AC-41 (tests), AC-58 (safe text) and AC-62 (dependencies) apply to every change.

## Rules that the designs must follow

- **Only finished formats are offered.** The form offers knockout from 018 and groups from 019.
- **Unknown teams.** A stored match must have two teams. So a knockout match is stored only when both teams are known. Until then the bracket shows "Winner of match 3".
- **Tied knockout match.** There is no super over until 011. The scorer must choose who goes through. The app never chooses by itself.
- **Undo after a knockout result.** If the next match has not started, its team is corrected. If it has started, the undo is refused with a clear message.
- **Fixtures made again.** This is refused when any match of the tournament has started, so no score is lost.
- **Fixture team change.** Only for a match that has not started, and only to a team in the tournament.
- **Net run rate** uses the balls of the engine. A side that is all out counts its full overs. A match with a broken record shows an error, it is not left out silently.
- **Match limits.** The match keeps the overs and ball type of the tournament. The setup locks these fields.

## Moved or not possible yet

- Tournament filter on the Matches list (AC-21): moves to 012, because the Matches list itself is built there.
- Rain-shortened and no-result matches: need 010. The points table already counts them in its unit tests (AC-20).
- Super over: needs 011.
- Co-admins (FR-22): need the sign-in of 005. Until then the page shows "Sign in to invite co-admins".
- AC-42 says that all of M2 must be live first. The user changed the order on 2026-12-26, so it now means 002, 006, 007 and 014. The spec is corrected when this plan is approved.

## After approval

Write the proposal, spec, design and tasks of each change just before its build. Record the split in `tasks.md` and `spec.md` of this change.
