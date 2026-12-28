# Code Review Report: 017-points-table

**Reviewed:** 2026-12-29
**Model:** Claude Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

10 findings: 0 BLOCK, 5 WARN, 5 INFO.

I found no wrong figure or wrong order for data that today's screens can write. Checked by reading the code: all out (also on the last ball, and on the winning run), chase, a win with no legal ball, level groups of 3 or more, and the sort comparator (it is a consistent order). `lib/db/pointsTable.test.ts` passes (4 of 4). I did not run the other tests, a build or Playwright. Matches made by `app/page.tsx` through `legacy.ts` have no tournament, so `syncLegacyMatch` cannot make tournament figures old.

## Findings

### [WARN] lib/db/matchStore.ts:42 and lib/db/pointsTable.ts:23-24 - Saved figures have no version of the calculation
**Problem:** `meta` figures are used while `saved.rev === match.rev` and the kind and winner are the same. Nothing records which rule made them.
**Failing case:** A later change edits `oversBalls` (standings.ts:13-16), for example for shorter matches (010), retired batters (008), or a bug fix. Every match already finished on the device keeps the old runs and balls. The table mixes old and new rules and shows no error.
**Fix:** Add `v: 1` to `Figures`, use the saved value only when `v` matches, and raise it when `inningsScores` changes.

### [WARN] lib/db/pointsTable.ts:21 with lib/domain/standings.ts:36 - A plain Error can be thrown inside the live query
**Problem:** Only `MatchDataError` is caught (pointsTable.ts:41). For `walk_over`, `finishedMatch` returns before any check of the winner. `standings` then throws a plain `Error`, outside the `try` (pointsTable.ts:46).
**Failing case:** A completed tournament match has `result: { kind: 'walk_over', winner: <id of a third team or any uuid>, reason: 'Late' }`. The schema accepts it. `useLiveQuery` throws during render, and `app/error.tsx` replaces the whole tournament page. No match is named, so AC-114 and FR-36 fail. No screen writes this today; 010 or sync (005) can.
**Fix:** In `finishedMatch`, throw `MatchDataError` when a `winner` is not `teamA` or `teamB`. Add this case to the SR-31 test.

### [WARN] lib/db/pointsTable.ts:37 - A match with status `abandoned` is left out without any message
**Problem:** The query takes only `status: 'completed'`. The schema also has the status `abandoned` (lib/domain/schemas.ts:39), and `app/page.tsx:30` treats it as a done match.
**Failing case:** A match stored as `status: 'abandoned', result: { kind: 'abandoned', reason: 'Rain' }` gives no P, NR or point to either team. AC-20 says it counts as NR, and FR-36 says a match is never left out silently. The unit tests only use `status: 'completed'` (pointsTable.test.ts:96). No screen writes `abandoned` today.
**Fix:** Count both statuses, or write in the design that 010 must store an abandoned match as `completed`, and test that.

### [WARN] lib/db/pointsTable.ts:24 - A match whose balls cannot be replayed is counted when figures exist
**Problem:** With saved figures, the balls are not read. SR-31 first sentence says such a match is never counted. SR-31 last sentence allows the saved figures. The two conflict.
**Failing case:** A finished match loses or damages one event row, and the match row does not change. The table still counts it, and opening the match from the fixtures shows a data error. pointsTable.test.ts:86-89 proves this behaviour (all events cleared, same table). The SR-31 ball case only passes because of `db.meta.clear()` at pointsTable.test.ts:126.
**Fix:** Change the words of SR-31 and AC-114 to state this exception, or also save a small check of the events (for example their count) and replay when it differs.

### [WARN] lib/db/pointsTable.ts:23-27 - NFR-2 (32 teams under 500 ms) is not proven, and old matches never get figures
**Problem:** No test measures or guards NFR-2. reports/T56.md gives 0.6 to 0.7 s by hand, page load included. A match with no figures is replayed on every run of the live query, and the result is never saved.
**Failing case:** A league whose matches were finished before this change (or come from sync) replays all balls on each page open and after each change to the read tables. The measured cost for 496 such matches was 9 s.
**Fix:** Add a timing test for the case with figures. Decide if replayed figures should be saved later (a write outside the read transaction), or record the limit in the design.

### [INFO] lib/db/pointsTable.ts:24 - The same `rev` can mean different balls after sync (005)
**Problem:** Two devices start from rev 2. Each finishes the match with the same winner but other runs; both rows become rev 3. Device A pulls B's row and events and keeps its own figures. Also, `appendEvent` and `undoLastEvent` (repo.ts:264, 290) change balls without a new match rev.
**Suggestion:** Make 005 delete or rewrite `figures:<matchId>` whenever it writes the match or its events.

### [INFO] lib/db/pointsTable.ts:21 - `no_result` is not compared with the balls
**Problem:** A match whose balls give a win, but whose row says `no_result`, counts as NR with no error. SR-31 says a stored result that is not the result of its balls is never counted. A real rain case needs this path, so 010 should define which stored results may differ from the balls.

### [INFO] lib/domain/standings.test.ts:25-30 and e2e/points-table.spec.ts:42,77-80 - Parts of the criteria are only weakly tested
**Problem:** AC-26 example 2 passes `120` balls by hand, so it would pass if `oversBalls` were wrong for 17.3 overs (the engine test at standings.test.ts:67 covers a 2-over all out, which is enough for the rule, but not this worked example). No test covers all out on the last ball, or Undo followed by a new finish with a new winner (new figures replace old ones). The AC-27 custom points never change the order. AC-115 is checked with one finished match and one-digit figures. AC-114 checks only the Fixtures heading for "the rest of the page still works".

### [INFO] components/tournaments/PointsTable.tsx:13,16-19 - The broken match can be named "Unknown team"
**Problem:** In the SR-31 case "has a team that is not in the tournament", `names` has no entry for that team, so the link reads "Unknown team v Lions". The link still opens the right match.

### [INFO] components/tournaments/PointsTable.tsx:25-38 and app/globals.css:76 - Small accessibility gaps
**Problem:** At 375 px, by my width estimate, the table fits. At 320 px with a large NRR it can scroll inside `.scroll`, which has no `tabIndex`, so keyboard users in some browsers cannot scroll it. The column letters are explained only in a note after the table, not linked to it. The dash for "no NRR" may be read as nothing by a screen reader.
**Suggestion:** Add `aria-describedby` from the table to the note, and `<abbr title>` or hidden text for the dash.

## Verdict Rationale

There is no BLOCK finding. The points, net run rate and order are correct for the matches the app can make now, and Undo takes a match out correctly. The WARN items are about data that later changes can create (walk-over, abandoned, changed NRR rules), one conflict in the words of SR-31, and the missing proof of NFR-2. The first three WARN items are small fixes and are best done in this PR.
