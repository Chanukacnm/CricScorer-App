# Split plan: Player statistics

**Created:** 2026-12-30
**Status:** ✅ Approved by the user on 2026-12-30

Player statistics are too big for one PR (cap: 400 changed lines, tests not counted). This plan splits them into three changes, one PR each. Each one is deployed and checked on the live site before the next starts. The line counts are guesses. If a change grows over the cap, it is split again.

| Order | Change | What the user can do after it | Requirements | Guess (lines) |
|---|---|---|---|---|
| 1 | 022-fielders | Choose who took the catch, made the run out or the stumping when a wicket falls. "Caught and bowled" gets its own button | FR-11 (part), AC-12, AC-13, AC-74, AC-91 (without the free hit). This is T39 of 008 | 200 |
| 2 | 004-player-stats | See the career record on the player page: batting, bowling and fielding | FR-23, AC-31 | 350 |
| 3 | 023-stats-filters | Show the record for one tournament, one team or one ball type, and see the last 10 innings | FR-24, FR-25, AC-32, AC-33 | 250 |

AC-40 (offline), AC-41 (tests), AC-58 (safe text) and AC-62 (dependencies) apply to every change.

## Why the fielders come first

The scoring pad does not ask for the fielder today. A catch or a run out is stored without a name, so it cannot be counted for any player. This cannot be corrected later for matches that are already scored. T39 therefore moves out of 008. The rest of 008 (free hit, "all run, no boundary", ball note) stays in its place after the statistics.

## Rules that the designs must follow

- **What counts.** Only finished matches with a win or a tie. A walk-over is not a match played. Matches outside a tournament count too.
- **Matches played.** A player who was in the playing XI has played the match, also when they did not bat or bowl.
- **No made-up numbers.** An average without a dismissal, or a bowling average without a wicket, is shown as "–", not as 0.
- **50s and 100s.** An innings of 100 or more counts as a hundred only.
- **Duck.** Out for 0. A batter who is 0 not out has no duck.
- **Best bowling.** More wickets first, then fewer runs.
- **Fielding.** Caught and bowled is a catch of the bowler. A catch by the keeper is a catch. One fielder is stored for a run out. A wicket with no stored fielder is counted for nobody, and the page says that such wickets are not in the figures.
- **Team filter.** The team the player played for in that match, not the team they are in now.
- **Filters.** One filter at a time, as in FR-24. The last 10 innings follow the filter.
- **Order of the innings.** By the time of the first ball, newest first. A fixture can have no date.
- **Broken match.** The record is not shown. The page names the match, as in the leaders.
- **Speed.** The figures of each match are kept in `meta`, as for the leaders. `FIGURES_VERSION` goes up in 004, and old matches are replayed once.

## Not possible yet

- A 4 or 6 that was run counts as a boundary until "all run, no boundary" of 008.
- Matches that stopped early need 010. A super over (011) must not count.
- The figures use matches on this device only, until the online sync of 005.

## After approval

Write the proposal, spec, design and tasks of each change just before its build. Record the split in `spec.md` and `tasks.md` of 004 and 008.
