**Verdict:** PASS

# Verify report: 023-stats-filters

**Verified:** 2026-12-30
**Commit tested:** `0bb8fd74978348c6737efbed9f8595e9d706f9cd` (branch `specclaw/023-stats-filters`, working tree clean before this file). The commit is older than the first log of the run.

I did not start a build, a test or a server. The numbers come from the logs of the run. The code and the tests were read.

## Numbers of the run

| Step | Result |
| --- | --- |
| `npm run build` (`build.log`) | compiled, TypeScript finished, 12 of 12 static pages |
| Unit tests (`unit.log`) | 23 files passed, 407 of 407 tests |
| `npm run check` (`check.log`) | exit 0: typecheck, check-bundle OK (23 files), check-secrets OK (391 files), check-html OK (100 files) |
| Browser, mobile 375 px (`mobile.log`) | exit 0, 71 passed (4.5 min) |
| Browser, desktop 1280 px (`desktop.log`) | exit 0, 71 passed (4.6 min) |

These browser tests in `e2e/career.spec.ts` are named below. Each one has `ok` in both `mobile.log` and `desktop.log`:

- **E1** `:18` "the player page shows the career record, offline too, and names a broken match"
- **E2** `:60` "the record opens each time, also when old figures are worked out again"
- **E3** `:83` "the filter and the last 10 innings, offline too, and Undo of the only match of a filter"

## Own check of the unit test numbers

- AC-32: the four matches have 1, 2, 4 and 8 runs. All 15; tournament X 1; tournament cup 8; team X 1+4+8 = 13; team Z 2; tennis 1+2 = 3; leather 4+8 = 12. The test expects the same.
- AC-141 (domain): matches 1 to 12 are on 1 to 12 January. Match 20 is the newest, but the player only fielded in it, so it has no row. The last 10 are m12 down to m3. The test expects the same.
- AC-140 (database): the match for Cats is played second, so it is first. Batting 4 off 2 (out), bowling 0/6 in 0.1 over. The match for Ants: 6 off 2 (out), bowling 0/7 in 0.2 over. The test expects the same.

## Acceptance criteria

- AC-32: pass — `filterKeys`, `filterMatches` (`lib/domain/career.ts:42-43`); test "AC-32: each filter counts its own matches only" (`lib/domain/career.test.ts:63`).
- AC-140: pass — keys come only from the counted matches (`lib/db/career.ts:25-32`, `components/players/Career.tsx:48-63`); team of the match (`career.ts:28`); archived tournaments are still read (`career.ts:23`); no tournament key for a match outside one (`domain/career.ts:42`). Tests: "AC-140: gives the tournament, team and ball type of each match" (`lib/db/career.test.ts:94`), "AC-32" (`domain/career.test.ts:68`), E3 (option list, `e2e/career.spec.ts:113`: no team of an opponent is offered).
- AC-141: pass — `lastInnings` filters, sorts by `at` and cuts at 10 (`lib/domain/career.ts:49-59`); `at` is the first ball not undone (`lib/db/matchStore.ts:51-54`); the table gets the filtered matches (`Career.tsx:55`, `:74-76`). Tests: "AC-141: the last 10, newest first…" (`domain/career.test.ts:71`), "AC-141: the time of an innings is its first ball that was not undone" (`lib/db/career.test.ts:116`), start time against ball order (`lib/db/career.test.ts:113`), E3 (rows follow the filter).
- AC-33: pass — `Career.tsx:64-77`; E1 (career table), E3 (table "Last 10 innings" with both rows).
- AC-40: pass — E3 sets the network off (`e2e/career.spec.ts:103-104`) and then uses the filter and the last innings.
- AC-41: pass — build, 407 unit tests, typecheck (in `check`), 71 + 71 browser tests. The test script is `vitest run`.
- AC-42: pass — by the dispatcher's report: PR 16 (004) was deployed, and all 70 browser tests passed on the live site on both sizes on 2026-12-30. I did not check this myself.
- AC-58: pass — no `dangerouslySetInnerHTML` (check-html OK, and my own search); a team name with `<i>` shows as text in the list and the link (E3, `:113`, `:119`), also `<b>` in E1 (`:56`); no sideways scroll (E1 `:46`, E3 `:114`, run at 375 px in `mobile.log`).
- AC-62: pass — `package.json` and `package-lock.json` have no change against `main`; check-secrets OK; my own search for key shapes under `.specclaw/changes/` found nothing.
- AC-142: pass — SR-37 clause by clause below.

## AC-142 / SR-37, clause by clause

| Clause | Result | Code | Test |
| --- | --- | --- | --- |
| A filter never hides a broken match | pass | `loadCareer` takes no filter; `Career.tsx:40` returns the error before the filter (`:54`) | By structure only. No test chooses a filter and then breaks a match |
| The check covers all finished matches of the player before a filter | pass | `career.ts:20`, `:24-33` | "AC-139 (SR-36)" `lib/db/career.test.ts:134`; E1 |
| The time of an innings comes from its stored balls | pass | `matchStore.ts:51-54`, version 4 at `:44` | `career.test.ts:116-131`; old figures replayed at `:78` |
| Without a ball: broken (when the figures are worked out) | pass | replay refuses the result; `matchStore.ts:52` is a second guard | `career.test.ts:151-155` (refused as "not the result of its balls") |
| Without a valid time: broken | pass | `career.ts:26` | `career.test.ts:157-160` (no value, empty, "yesterday") |
| A team is not stored: broken | pass | `career.ts:27` | `career.test.ts:162-165` |
| The tournament is not stored: broken | pass | `career.ts:31` | `career.test.ts:144-145` |

## FR-44, rule by rule

| Rule | Result | Evidence |
| --- | --- | --- |
| One filter at a time, "All matches" first | pass | one `select`, state `'all'` (`Career.tsx:37`, `:57-63`); E3 `:113` |
| Only tournaments, teams and ball types of finished matches; start date after a tournament | pass | `Career.tsx:48-52`, `:59`; E3 `:113` |
| Team of that match, not of now | pass | `career.ts:28`; `career.test.ts:94` |
| The filter changes the number, all figures and the last innings | pass | `Career.tsx:55`, `:65-76`; E3 `:115-118` (number, batting, rows). Bowling figures and fielding come from the same filtered list; E3 does not read them |
| Filter gone after Undo: all matches count | pass | `Career.tsx:54`; E3 `:121-126` |
| Last 10, one row for each match, none without batting and bowling | pass | `domain/career.ts:49-59`; `domain/career.test.ts:71-76` |
| Newest first by the first ball; the date is its day | pass | `domain/career.ts:58`, `Career.tsx:11`, `:24`. The order is tested. The date text is not tested; it was checked by reading |
| Batting runs, balls, "*"; bowling wickets/runs, overs | pass | `domain/career.ts:54-55`; `domain/career.test.ts:78-83` |

## Edge cases

| Case | Result | Evidence |
| --- | --- | --- |
| No finished match: no list, no table | pass | `Career.tsx:47`; E1 `:24-25` |
| Matches, but never batted or bowled | pass | `Career.tsx:18` "Has not batted or bowled yet."; `domain/career.test.ts:75` (no rows). The text on the page is not tested |
| Two matches on the same day: order by time | pass | full time stamp compared (`domain/career.ts:58`); `lib/db/career.test.ts:113` |
| Scored later than played: the day it was scored | pass | `at` is the `createdAt` of the ball (`matchStore.ts:53`); by reading |
| Moved from version 1: the day of the move | pass | the move makes new events with the time of now; by reading, no test |
| Only match of the filter undone, then ended again | pass | the choice is kept in `chosen`, `Career.tsx:54`. E3 tests the first half. "The filter counts again" is by reading |

## Open points (none blocks)

1. No test for: a filter plus a broken match; the date text in a row; the text "Has not batted or bowled yet."; the filter counting again after the match ends again.
2. A finished match with current saved figures and lost ball rows is not seen as broken. SR-37 allows this ("seen when its figures are worked out").
3. `review-report.md` and `security-report.md` describe the code before commit `0bb8fd7`. Their points about the missing tests, the `at` check and "Unknown team" are fixed in the code tested here. No new review ran on the fixes.
4. `security-review.md` and `security-report.md` are the same file twice.
5. `status.md` and `state.json` still show the phases before build.
6. Known and accepted in `design.md`: two teams with the same name give two equal choices; a screen reader hears the number of matches only when it changes.
