# Design: Filters and last 10 innings

**Change:** 023-stats-filters

- **Time of the first ball.** `figuresOf` in `lib/db/matchStore.ts` also gives `at`, the time of the first ball that was not undone. It is kept with the figures of the match, so the player page does not read all balls. `FIGURES_VERSION` becomes 4, so old matches are replayed once.
- **`loadCareer` gives the matches, not the sums.** Each one has its id, `at`, both teams, tournament, ball type and figures. It also gives the names of the teams and the tournaments. A change of the filter reads nothing from the database.
- **`lib/domain/career.ts` stays pure.** `filterKeys(match)` gives the keys of a match (`tournament:<id>`, `team:<id>`, `ball:<type>`). The list and the filter both use it, so each choice has at least one match. `lastInnings` gives the rows of the table as text.
- **A broken match** stops the whole record, also when the filter would leave it out. The page cannot know that the rest is right.
- **Screen:** `components/players/Career.tsx`. One `select` with groups (tournaments, teams, ball types), like the list of the leaders. The table has three columns, so it fits on a phone; the date is under the other team.
- **For 010:** a match that stopped early can have no ball. `at` must not be needed there.
- **For 011:** a super over must not give a row.
- **New dependencies:** none.

## After the review

- A match whose team is not stored is broken, also when its figures are current. Before, the table showed "Unknown team".
- Tests for a match without a ball, a wrong time and a lost team.
- A match moved from version 1 has the time of the move: the old data has no time. This is in the spec now.
- Not changed: two teams with the same name give two equal choices; a screen reader hears the number of matches only when it changes. Saved figures are used without reading the balls when version, `rev` and result agree (SR-36).

## After the verify

- PASS at the first try. No code changed after it.
- No test uses a filter together with a broken match. The check runs before any filter, so a filter cannot hide it.
