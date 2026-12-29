# Design: Points table

**Change:** 017-points-table

- **`lib/domain/standings.ts`**: `standings(teamIds, points, matches)` is pure. Each match has its two teams, its `MatchResult`, and the innings (team, runs, balls to count). It returns the rows in order.
- **`oversBalls(state, k)`** in the same file gives the balls to count for NRR: the full overs when the side is all out, else the legal balls.
- **NRR** is kept as a number and shown with a sign and 3 decimals. For the order it is rounded to 9 decimals, so that a rounding error of the computer cannot decide a place. Null when the team faced or bowled no ball in the counted matches; it sorts as 0.
- **Head-to-head** is the number of wins in the matches between the teams that are level. This also works for more than 2 teams, where comparing pairs could go in a circle.
- **Walk-over** (the stored type exists, no screen makes it yet): a win and a loss, left out of NRR.
- **`lib/db/pointsTable.ts`**: `loadPointsTable(tournamentId)` reads the finished matches in one read transaction and replays their balls. Win and tie: the result of the balls must be the stored one (the kind and the winner; the text has team names, which can change). An error of one match is returned as `{ broken }` with the match, because the hook must not throw while the page renders.
- **The table is not stored.** A stored table could be wrong after Undo.
- **The figures of one match are stored** (runs and balls of each innings), because reading the balls is slow: 496 matches of 20 overs have 140,000 balls and events, and the table took 9 s. `saveAction` writes them in the transaction of the last ball, into the `meta` table of this device (no new table, never synced), with the `rev` and result of the match. They are used only while the match has the same `rev` and result, and the figures have the present version (a change of the rules in 008 to 011 must raise `FIGURES_VERSION`); else the balls are replayed.
- **For 005:** a finished match that comes from another device has no figures here, so its balls are replayed each time. The sync should write them.
- **`components/tournaments/PointsTable.tsx`** is shown above the teams on the tournament page. The letters are explained in a line below the table.
- **Finished** is every status except `scheduled` and `live`: 010 stores a no result with the status `abandoned`.
- **018 and 019** must leave knockout matches out, and call `standings` once per group.
- **NFR-2:** with the figures read, the sums for 992 matches of 32 teams take about 0.1 s (measured by hand, limit 0.5 s); reading is the slow part. It has no automatic test, the times are in `reports/T56.md`. A match without saved figures (finished before this change, or from sync later) takes about 20 ms each time the page opens.
- **Accepted for now:** `no_result` is not compared with the balls; replay does not see a missing `seq`; a match with a team outside the tournament is named "Unknown team". No screen can write such rows. 005 must validate them.
- **New dependencies:** none.
