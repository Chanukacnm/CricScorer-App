**Verdict:** PASS

# Verify report: 004-player-stats

**Commit tested:** `3ef6c62e2c8c071ef06e56a28ef98b5213457a15`, branch `specclaw/004-player-stats`, compared with `main`.
**Date:** 2026-12-30

## The numbers of the run

| Step | Result |
|---|---|
| Build | passed |
| Unit tests | 402 of 402 passed, 23 files |
| Check | passed: typecheck; bundle (23 files); secrets (379 files); HTML (100 files) |
| Browser, mobile (375 px) | 70 of 70 passed (4.3 min) |
| Browser, desktop (1280 px) | 70 of 70 passed (4.3 min) |

## The first run: FAIL (commit `9e469e0`)

- Unit 402 of 402, build and check passed, mobile 70 of 70, **desktop 69 of 70**.
- Failed: `e2e/leaders.spec.ts:62` "the lists of a knockout, and a broken match is named (AC-134, SR-35)", on desktop only. So AC-41 failed.
- Cause: the test read the two team names at once. Before the names are loaded, the setup page shows "Team 1 v Team 2" (`components/match-setup/Wizard.tsx:41`). The test then waited for a part named "Team 1" until the time ran out.
- Fix (commit `3ef6c62`): the test waits until both real names show, and reads them after that. `git diff 9e469e0 3ef6c62` shows only `e2e/leaders.spec.ts` (3 lines added, 1 removed).
- My view of the fix: it is correct and hides no product fault. No check was removed or made weaker. If the names never load, the test still fails. The placeholder text is a short loading state that was there before this change.

## Acceptance criteria

- AC-31: pass — I worked out the five matches myself (table below). Every column agrees with `lib/domain/career.test.ts:27-31`, test "every column". Best bowling with equal wickets: `:34-35`. Unit run passed.
- AC-137: pass — `lib/domain/career.test.ts:59`, "from the balls of a match": catches, run out, stumping, caught and bowled to the bowler, catch without a fielder to nobody, maiden by bowler id. A four that was run and a leg-bye four are not counted. Code: `lib/domain/leaders.ts:13,24-26`. See open point 2 about fours.
- AC-138: pass — by clause:
  - Finished matches with the player in the XI only: `lib/db/career.test.ts:30` (match of other teams, match in progress). Code: `lib/db/repo.ts:398`, `lib/db/pointsTable.ts:63`.
  - In and outside a tournament: `lib/db/career.test.ts:45`.
  - Undo of the last ball takes the match out: `lib/db/career.test.ts:39-40`.
  - Walk-over does not count: `lib/db/career.test.ts:63`; `lib/db/career.ts:18`.
  - Old figures are replayed once: `lib/db/career.test.ts:72` (version 3 stored for this player's match only). "Once" (no second write): `lib/db/leaders.test.ts`, shared `keepFigures`.
  - Browser: `e2e/career.spec.ts:60`, "the record opens each time, also when old figures are worked out again", passed on mobile and desktop.
- AC-33 (record part): pass — `e2e/career.spec.ts:18`, passed on both sizes. No record text before the first finished match (`:24`), then the Batting and Bowling numbers, and Fielding for another player.
- AC-40: pass — `e2e/career.spec.ts:41` sets the network off before the record is opened. Passed on both sizes.
- AC-41: pass — on `3ef6c62`: build, 402/402 unit tests and typecheck passed; browser tests 70/70 at 375 px and 70/70 at 1280 px.
- AC-42: pass, **by the dispatcher's report** — 022 was tested on the live site on 2026-12-30. I did not open the live site. I did check that PR 15 was merged at 16:03 (+05:30), before the first commit of 004 (16:58) and T21 (17:00).
- AC-58 (SR-16): pass — by clause:
  - Names show as text: `e2e/career.spec.ts:20,56` (team name `<b>Team</b> 2` shows as typed, both sizes); `e2e/players.spec.ts:206` (player name with HTML, both sizes).
  - No `dangerouslySetInnerHTML`: check-html passed; my own search of `app`, `components`, `lib` found none.
  - No sideways scroll at 375 px: `e2e/career.spec.ts:46-47`, mobile run.
- AC-62 (SR-20): pass — by clause:
  - No new dependency: `package.json` and `package-lock.json` have no difference from `main`.
  - No key-shaped strings under `.specclaw/changes/`: check-secrets passed; my own search found none.
- AC-139 (SR-36): pass — by clause:
  - Record comes only from stored balls of finished matches: `lib/db/pointsTable.ts:63` and `lib/db/career.ts:18`; `lib/db/career.test.ts:30,63`.
  - Saved figures used only when version, `rev` and result agree: `lib/db/pointsTable.ts:23`. Version: `lib/db/career.test.ts:72`. Result: `:99-100`. `rev`: shared tests in `lib/db/pointsTable.test.ts` and `lib/db/leaders.test.ts`.
  - Broken, no result: `lib/db/career.test.ts:97-98`.
  - Broken, another result than its balls: `lib/db/career.test.ts:99-100`.
  - Broken, figures for a team the player was not in: `lib/db/career.ts:19-21`; `lib/db/career.test.ts:102-105` (batting, bowling and fielding).
  - Then no record, and the page names the match: `lib/db/career.test.ts:87` (unit); `e2e/career.spec.ts:52-57` and `:60` (e2e, both sizes); `components/players/Career.tsx:9-12`.

## AC-31 worked out by hand (player Ann)

| Match | Batting | Bowling (balls-maidens-runs-wickets) | Fielding |
|---|---|---|---|
| 1 | 56 not out, 40 balls, five 4s, two 6s | 24-1-20-3 | 2 catches |
| 2 | 100 out, 60 balls, eleven 4s, four 6s | 24-0-18-3 | none |
| 3 | 0 out, 1 ball | 30-2-25-5 | 1 catch, 1 run out, 1 stumping |
| 4 | 0 not out, 0 balls | 7-0-9-0 | none |
| 5 | did not bat | did not bowl | none |

| FR-23 column | My value | Test value |
|---|---|---|
| Matches | 5 | 5 |
| Innings / Not outs | 4 / 2 | 4 / 2 |
| Runs / Balls | 156 / 101 | 156 / 101 |
| Highest score | 100 | 100 |
| Average | 156 / 2 = 78.00 | 78.00 |
| Strike rate | 15600 / 101 = 154.5 | 154.5 |
| 50s / 100s | 1 / 1 | 1 / 1 |
| 4s / 6s | 16 / 6 | 16 / 6 |
| Ducks | 1 (match 3 only) | 1 |
| Overs / Maidens | 85 balls = 14.1 / 3 | 14.1 / 3 |
| Runs / Wickets | 72 / 11 | 72 / 11 |
| Best figures | 5/25 | 5/25 |
| Bowling average | 72 / 11 = 6.55 | 6.55 |
| Economy | 432 / 85 = 5.08 | 5.08 |
| Bowling strike rate | 85 / 11 = 7.7 | 7.7 |
| 3-wicket / 5-wicket hauls | 2 / 1 | 2 / 1 |
| Catches / Run outs / Stumpings | 3 / 1 / 1 | 3 / 1 / 1 |

## FR-43 counting rules

| Rule | Result | Evidence |
|---|---|---|
| Won or tied, player in the XI, also without batting or bowling | pass | `lib/db/career.test.ts:30,45` |
| Walk-over and match in progress do not count; matches outside a tournament count | pass | `lib/db/career.test.ts:30,45,63` |
| Innings counts when the batter came to the crease, also without a ball | pass | `lib/domain/engine.ts:189,221`, `lib/domain/leaders.ts:20`; 0-ball innings in match 4 of AC-31 and Ant Two in `career.test.ts` |
| 100 or more is a hundred only; 5 wickets or more is a 5-wicket haul only | pass | `lib/domain/career.ts:22,33`; `career.test.ts:39` (49, 50, 99, 100 and 2, 3, 4, 5 one by one) |
| Duck is out for 0 | pass | `career.ts:23`; match 3 counts, match 4 does not |
| Highest score: runs, then not out | pass | `leaders.ts:43`; `career.test.ts:36` (both orders) |
| Best bowling: more wickets, then fewer runs | pass | `leaders.ts:44`; `career.test.ts:34-35` |
| Caught and bowled is a catch of the bowler; no fielder counts for nobody; the page says so | pass | `leaders.ts:25-26`; `career.test.ts:59`; note text at `Career.tsx:30` (no test reads this note) |
| No number possible: "–", never 0 | pass | `career.ts:10`; `career.test.ts:46` |

## Edge cases

| Case | Result | Evidence |
|---|---|---|
| No finished match: says so, no numbers | pass | `e2e/career.spec.ts:24-25`, both sizes |
| Not batted or not bowled: that part says so | pass | "Has not bowled yet." `e2e/career.spec.ts:50`. "Has not batted yet." is in `career.ts:44`, no browser test reads it |
| Played for two teams: all matches count | pass by code reading | `career.ts` filters by player id only; the team is found for each match (`lib/db/career.ts:19`). No test |
| Only wides bowled: no economy | pass | `career.test.ts:46` (0 balls, 3 runs) |

## Open points

1. The match setup shows "Team 1" or "Team 2" while a team name is loading (`Wizard.tsx:41`). It is old code, outside this change. The same text would also stay if a team record were missing.
2. The unit test of AC-137 checks only that one four is counted in total, not which batter got it (`career.test.ts`, last line). The code takes the fours from the same scorecard row as the player id, and the browser test shows the right count for Ann.
3. No test for a player with matches for two teams.
4. A "–" alone may not be spoken by some screen readers (from the code review, not changed).
5. The sideways scroll check does not run on the broken-match message.
6. `state.json` still says phase "tasks" and `status.md` is old.
7. `saveAction` in `lib/db/matchStore.ts` has the same plain `await` pattern that `inside` corrects. It is old code, outside this change.
