# Design: Player career record

**Change:** 004-player-stats

- **Figures of one match** (`playerFigures` in `lib/domain/leaders.ts`) get the fours, the maidens and a list `field` (catches, run outs, stumpings). `FIGURES_VERSION` becomes 3, so the figures of old matches are replayed once.
- **`lib/domain/career.ts`** is pure. `career(playerId, matches)` gives the number of matches and three parts (batting, bowling, fielding), each a list of label and text. The page only shows them.
- **Best innings and best bowling** use the same order as the leaders (`highKey`, `bestKey`). The rule "more than 0" moves from these keys to the lists of the leaders, because a career can have a highest score of 0.
- **`lib/db/career.ts`** goes through the finished matches of the player with `countMatches`, like the points table and the leaders. The first broken match stops it.
- **`listMatches` gets a filter `playerId`** (in the playing XI). `keepFigures` takes a match filter, so it works for a tournament and for a player.
- **`inside` in `lib/db/schema.ts`.** Dexie finds the open transaction by a mark ("zone") that a plain `await` of our own async function can lose while other reads run on the same page. The player page runs three reads at once, and about 1 of 5 visits failed with "Transaction committed too early". `inside(step)` keeps the mark. It is used in `loadCareer` and in the steps of `lib/db/pointsTable.ts`. Measured in Chrome: 16 of 80 visits failed before, 0 of 60 after, also for a broken match. The tournament and match pages did not fail (0 of 80). A browser test opens the page 36 times.
- **Screen:** `components/players/Career.tsx`, above the form. A grid of label and number, so 12 numbers fit on a phone without a wide table.
- **For 010:** a match that stopped early must count. Now only a win or a tie counts (`isPlayed`).
- **For 011:** a super over must not count.
- **For 023:** the filters go into `loadCareer`.
- **New dependencies:** none.

## After the review

- `inside` is now used for every step of the points table and the leaders too. They did not fail in the measurements, but they had the same weakness.
- The limits (49, 50, 99, 100 runs; 2, 3, 4, 5 wickets) are tested one by one. The check for a wrong team is tested for batting, bowling and fielding.
- The labels are "3-wkt hauls" and "5-wkt hauls". The loading texts are announced by a screen reader.

## After the verify

- The first verify said FAIL: one desktop test read the team names while the page still showed "Team 1 v Team 2". The test now waits for the names. The whole run was repeated and the second verdict is PASS.
- Open: `saveAction` in `lib/db/matchStore.ts` awaits its own functions without `inside`. It has not been seen to fail for this reason. Check it before 008.
