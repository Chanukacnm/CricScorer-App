# Verification Report: 017-points-table

**Verified:** 2026-12-29
**Model:** Sonnet 5.6
**Verdict:** PASS

Judged at commit 219904a (later commits change only `.specclaw/`) against spec.md and security-requirements.md of 017. AC-20 (tournament part), 26, 27, 40, 41, 42, 58, 62, 113 to 115, FR-19 and FR-36 are met. SR-31 is met for wins and ties; its words are wider than the code (see open point 1). No test failed. I found no wrong figure and no wrong order for data that the app can write today. NFR-2 (32 teams under 500 ms) is not proven (open point 2).

## Test results

Full run on 219904a by the main session. I read the logs. All are newer than the commit (commit 02:16:24, `.next/BUILD_ID` 02:16:42, logs 02:16:44 to 02:21:07).

| Log | Command | Result |
|-----|---------|--------|
| `unit.log` | `vitest run` | 15 files passed, 244 tests passed |
| `build.log` | `npm run build` | compiled, TypeScript finished, pages 12/12 |
| `check.log` | `npm run check` | typecheck clean, check-bundle OK (23 files), check-secrets OK (276), check-html OK (76) |
| `mobile.log` | Playwright, `mobile` (375 px) | 57 passed (3.8m), no failed or flaky line |
| `desktop.log` | Playwright, `desktop` (1280 px) | 57 passed (3.8m), no failed or flaky line |

Run by me:

- `npx vitest run lib/domain/standings.test.ts lib/db/pointsTable.test.ts lib/db/matchStore.test.ts`: 33 tests passed.
- `npx tsc --noEmit`: exit 0.
- Temporary tests (removed after the run): a second implementation of the order gave the same result as `standings` for 20,000 random leagues of 5 teams. Undo, then the same winner with other runs, gave a new table (NRR 15 to 24), the same as a replay of the balls. Some rows edited by hand (open point 3).

I did not run the build, a server or Playwright.

## Checks by hand

| Case | Result |
|------|--------|
| 180 and 160, both 20 overs | 9.000 - 8.000 = +1.000. Right. |
| 150 in 20; 120 all out in 17.3, counted as 20 | 7.500 - 6.000 = +1.500. With 105 balls it would be +0.643. Right. |
| 140 in 20; 141 in 93 balls | 7.000 - 9.097 = -2.097. Right. |
| 280 runs in 30 overs, 259 conceded in 40 | 9.333 - 6.475 = +2.858. Totals are added, not averaged. Right. |
| 6 all out in a 1 over match; 7 in 2 balls | 6.000 and 21.000, so +15 and -15. Right. |
| All out | `standings.ts:13-16`: wickets at XI - 1 give `overs x 6`, else the legal balls. Also right on the last ball and on the winning run. |
| 3 level teams | `standings.ts:58-64` counts wins only in matches where both teams are in the level group. In the test, Z has 2, Y 1 and X 0 such wins. Right. |

## Acceptance criteria

| ID | Result | Code | Test | How strong |
|----|--------|------|------|------------|
| AC-20 (tournament part) | Met | `standings.ts:37-44`, `pointsTable.ts:21,38` | `standings.test.ts:95`; `pointsTable.test.ts:112` (status `completed` and `abandoned`) | Strong. |
| AC-26 | Met | `standings.ts:13-20,45-57` | `standings.test.ts:19-58` (5 examples in comments), `:69`, `:82` | Strong. The test at `:69` uses the real engine for 17.3 of 20 overs and for all out on the last ball. |
| AC-27 | Met | `standings.ts:53,60-64`, `pointsTable.ts:49` | `standings.test.ts:95,108,117,127,133,139,144` | Strong. `:117` shows that other points values change the order. |
| AC-113 | Met | `PointsTable.tsx`, `app/tournament/page.tsx:42` | `e2e/points-table.spec.ts:30`; `pointsTable.test.ts:62,101` | Strong. Line before the first result, not counted while live, right figures, gone after Undo. |
| AC-114 | Met | `pointsTable.ts:40-47`, `PointsTable.tsx:15-21` | `e2e/points-table.spec.ts:58`; `pointsTable.test.ts:119` | Good. For "the rest of the page still works" only the Fixtures heading is checked. One limit: open point 4. |
| AC-115 | Met | `app/globals.css:73-76` | `e2e/points-table.spec.ts:30` (`html` and `.scroll` not wider; a 40 letter name) | Fair to good. Only one match, so the figures are short. No test with 2 or 3 digit points. |
| AC-40 | Met | offline shell of earlier changes | `e2e/points-table.spec.ts:30` | Strong. Same cells with the network off. |
| AC-41 | Met | - | the logs above | Strong. |
| AC-42 | Met | - | `vercel inspect`: deployment dpl_8yXNBnC5me7uBjyJtZJXiAjP2uGg, production, Ready, alias cricscorer-neon.vercel.app, created 2026-12-28 21:55:14, after the merge c367ef0 (21:54:42). Live browser logs: 55 passed at 375 px and 55 at 1280 px (21:59). First task commit of 017: 2026-12-29 02:10. | Good. The logs do not show the commit of the upload. |
| AC-58 (SR-16) | Met | `PointsTable.tsx:19,31` | `e2e/points-table.spec.ts:30` (markup as a team name, no `img`); check-html OK | Strong. |
| AC-62 (SR-20) | Met | no change to `package.json` or the lock file | check-secrets OK (it also scans `.specclaw/`) | Strong. |
| SR-31 | Met for win and tie | `pointsTable.ts:18-28,39-47`, `matchStore.ts:145-147` | `pointsTable.test.ts:82,101,119` | Strong for wrong stored result, missing result, wrong team, wrong walk-over winner and a lost ball without saved figures. Open points 1, 3 and 4. |
| FR-19 | Met | `standings.ts` | AC-26, AC-27 | Good. |
| FR-36 | Met | `pointsTable.ts:37-47` | AC-114 | Good. |

## Saved figures (`meta` table, FIGURES_VERSION)

- Undo: `saveAction` changes the match row (live, `rev` + 1). The table skips live matches. A new finish raises `rev` again and writes new figures in the same transaction. I found no way in the app to change the balls of a finished match and keep its `rev`. `syncLegacyMatch`, which writes balls another way, is not called by any screen.
- A later change of rules: the figures are used only with the same `v`. Nothing forces a developer to raise `FIGURES_VERSION` when `replay` or `oversBalls` changes. No test fails if this is forgotten.
- Points values are not saved. They are read each time.

## Review findings

| Finding | State |
|---------|-------|
| review WARN: no version on saved figures | Fixed (`FIGURES_VERSION`, test at `pointsTable.test.ts:82`). |
| review WARN, security WARN 2: plain Error stops the page | Fixed for errors that are thrown: `standings` runs inside the `try`, any error except a database error names the match. Not done: saved figures have no schema check (open point 3). |
| review WARN: `abandoned` status left out | Fixed. Tested. |
| review WARN, security WARN 1: saved figures counted without the balls | Not changed in code. Written as a limit in SR-31 and in the short note for 005. AC-114 words are not changed. |
| review WARN: NFR-2 not proven, old matches never get figures | **Not fixed and not fully documented.** See open point 2. |
| review INFO: weak tests | Partly added: 17.3 overs with the engine, last ball, Undo then a new result, points change the order. AC-114 and AC-115 tests are as before. |
| INFO: same `rev` after sync | Written in the note for 005. |
| INFO: `no_result` not compared with the balls; missing `seq` numbers; team name in an engine error text; link id not encoded; "Unknown team"; small accessibility gaps | Not changed. They stay only in the two review reports. design.md does not say they are accepted. |

## Edge cases of the spec

| Case | Result |
|------|--------|
| Match finished before this change: balls replayed | Unit test (saved figures deleted). |
| Won with no legal ball: dash, sorts as 0 | Unit test for the dash. Sort as 0 by reading `standings.ts:24`. |
| 3 or more teams level | Unit test and my random test. |
| Two teams, one win each: name decides | Unit test. |
| All out on the last ball | Unit test. |
| Renamed team; archived team | Unit test. |

## Open points

None blocks the merge. No screen or app path can cause points 3 and 4 today.

1. SR-31 says a match is counted "only from a replay of its balls". A no result, abandoned match and walk-over are counted without a replay (needed for AC-20). Change the words.
2. NFR-2 is not proven and no test guards it. `standings` itself is fast (496 matches: about 5 ms, plus about 110 ms for the check of each match, on this computer in Node). The measured page time is 0.6 to 1.4 s with saved figures, page load included (reports/T56.md). Without saved figures (match finished before this change, or from sync) all balls are replayed on every open: 9 s for 496 matches. Accept this limit in design.md, or fix it.
3. Rows edited by hand can give a wrong table with no error. A team of a match changed with the same `rev`: the saved figures are used, and a team gets a loss with no runs. A `walk_over` with no winner, or an unknown result kind, counts as NR. Saved figures without runs give a dash for NRR. Change 005 must validate pulled rows with the schemas and delete the saved figures.
4. Damage to the balls after the last ball is not seen (accepted in SR-31). AC-114 says a broken record shows no table, so its words should name this exception. SR-31 also says "opening the match shows it". This is true only when the damaged balls make the replay fail or show another score.
5. Teams level on wins inside a level group of 3 or more are ordered by name, also when one of them beat the other. The spec allows this. Tell the organiser, or decide again before 018.
6. Small: design.md calls the function `loadStandings`, the code has `loadPointsTable`. `matchStore.ts:41-42` has two doc comments one after the other.
