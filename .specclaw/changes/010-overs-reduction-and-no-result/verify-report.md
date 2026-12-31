# Verify report: 010-overs-reduction-and-no-result

**Date:** 2026-12-31
**Commit:** 95b3375
**Verified by:** an agent that did not write the change

**Verdict:** PASS

The code and the tests were read. The full test run was started by the main session on this commit. I read its result and logs. I also ran one scratch test of the engine, and removed it after.

## Run result

| Step | Result |
|------|--------|
| `npm test` | exit 0, 458 of 458 tests passed |
| `npm run build` | done by the web server of the Playwright run |
| `npm run check` | exit 0: typecheck, bundle, secrets (418 files) and raw HTML (103 files) all OK |
| Playwright, 375 px (`mobile`) | exit 0, 78 passed |
| Playwright, 1280 px (`desktop`) | exit 0, 78 passed |

The 2 tests of `e2e/overs-reduction.spec.ts` are in both runs. The logs show no flaky or skipped test.

### Scratch engine check

I wrote a small scorer of my own and compared it with the engine after every step.

2119 random matches (sides of 2 to 6 players, 1 to 12 overs): 97853 steps, 57741 balls, 6336 wides, 6311 no balls, 2821 retirements, 806 returns, 2662 penalties, 130 End innings, 331 stops and 5155 undos.

Reductions: 2051 in the 1st innings, 346 with "Keep target" and 442 with a new target. 276 of them ended an innings or the match. 2860 wrong reductions were refused.

Compared each time:
- overs, total, wickets, legal balls, batters and bowler of each innings;
- end of innings, target, result, winner and margin;
- bowler quota, and who can bowl;
- the net run rate inputs (`inningsScores`);
- which events Undo removes.

All agreed.

## Acceptance criteria

Short names of the browser tests in `e2e/overs-reduction.spec.ts`:
- **E1** (line 20): "fewer overs in both innings, a new target and a no result, with the network off"
- **E2** (line 90): "a match stops before its first ball: no result in the table, and a choice in the knockout"

| AC | Result | Code | Test that asserts it |
|----|--------|------|----------------------|
| AC-18 (revised target and overs end the match, revised line) | Pass | `lib/domain/engine.ts:82`, `:86`, `:115`, `:200-209` | `engine.test.ts:339` "in the 2nd innings need a target, and the revised one decides" (2 overs and target 14, not 8 and 70: the same rule), `:362`. E1 |
| AC-20 (no result with reason on the result line) | Pass | `engine.ts:210`; `actions.ts:112-117`; `components/scoring/Board.tsx`, `Pad.tsx` | `engine.test.ts:372`. E1 (board, match card, after reload) |
| AC-78 (less than now, not under overs started; target must be chosen) | Pass | `engine.ts:102-112`; `actions.ts:101-108`; `OversMenu.tsx` | `engine.test.ts:295`, `:328` (a wide starts an over), `:339`. E1 (button off until a choice, "Keep target", "New target") |
| AC-79 (quota, balls left, required rate, result; Undo) | Pass, see open point 1 | `engine.ts:99`, `:205`; `Board.tsx:5-7`, `:19` | `engine.test.ts:295`, `:314`, `:339` (Undo brings target and overs back). Balls left: E1 only. Required rate: no test |
| AC-92 (SR-25) | Pass | see SR-25 | see SR-25 |
| AC-93 (SR-26) | Pass | see SR-26 | see SR-26 |
| AC-146 (NR, no net run rate, figures count, no ball is no career match) | Pass | `standings.ts`; `lib/db/pointsTable.ts`; `leaders.ts`; `career.ts:26` | `pointsTable.test.ts:69`, `:83`; `leaders.test.ts:24` (stopped match inside it); `career.test.ts:69`; `groups.test.ts:126`; `lib/domain/leaders.test.ts:78`. E2 |
| AC-147 (choose who goes through, again until the next start) | Pass | `bracket.ts:17-19`; `lib/db/knockout.ts` (`chooseWinner`); `Bracket.tsx` | `knockout.test.ts`, "a stopped match in a knockout" (both kinds, choose, take back, lock after the next start). E2 |
| AC-148 (net run rate after a cut of the 2nd innings) | Pass | `standings.ts:22-25` | `standings.test.ts:82` (kept target and typed target) |
| AC-149 (menu between innings and before openers; end without a ball) | Pass | `components/scoring/Pad.tsx` (`more`), `MatchMenu.tsx` | E1 (menu between the innings), E2 (ends a match before the openers, league and knockout) |
| AC-40 (offline) | Pass | static page and IndexedDB only | `e2e/offline.spec.ts:34` and `:161` (browser closed and opened again). E1 scores with the network off |
| AC-41 (test, typecheck, build, e2e) | Pass | - | the run above |
| AC-58 (HTML as text) | Pass | the reason is plain JSX text | `check-html` OK. E1 uses `<img ...>` as the reason |
| AC-62 (dependencies and keys) | Pass | no change in `package.json` or `package-lock.json` | `check-secrets` OK |

## Security requirements

| SR | Result | Code | Test that asserts it |
|----|--------|------|----------------------|
| SR-25 (wrong `reduce` refused at save) | Pass | `schemas.ts:49-51`, `:208-212`; `engine.ts:105-112`, `:200-202`; `lib/db/matchStore.ts` (replay inside the save) | `matchStore.test.ts:121` (more overs, other innings, target 1000: nothing written); `schemas.test.ts:76`; `engine.test.ts:295` (under overs started, target in the 1st innings), `:448`, `:449` |
| SR-26 (no winner, no more events) | Pass | `schemas.ts:219-222`; `engine.ts:146` | `schemas.test.ts:77-79`; `engine.test.ts:372`, `:450`, `:451`; `matchStore.test.ts:121` (winner refused) |

SR-7 and SR-16 are kept: the reason has at most 140 characters and is shown as text.

## Edge cases

| Edge case | Result | Proof |
|-----------|--------|-------|
| Undo after overs reduction | Pass | `engine.test.ts:339`; E1; the random check |
| Reduction between the innings, before the first ball | Pass | E1; `standings.test.ts:82` |
| Revised target already reached | Pass | `engine.test.ts:362` |
| New overs equal to the overs bowled | Pass | `engine.test.ts:328` |
| Penalty runs after a revised target | Pass | `engine.test.ts:362` |

## Findings of the two reviews

| Finding | State | Proof |
|---------|-------|-------|
| Code WARN: a chosen bowler could pass the new quota | Fixed | `engine.ts:205`; `engine.test.ts:314` |
| Code WARN: "Keep target" and a typed target gave other net run rates | Fixed | `standings.ts:24`; `standings.test.ts:82` |
| Code WARN: paths without a test | Fixed | leaders, points table, stopped group match, `saveAction`, "Keep target" in E1 |
| Code NOTE: "Projected" and waiting penalty runs after a stop | Fixed | `Board.tsx` |
| Code NOTE: long reason at 375 px | Fixed in `app/globals.css` | - |
| Code NOTE: error message far from the button | Fixed in `Scorer.tsx`. No test checks the scroll | - |
| Code NOTE: disabled buttons say nothing about why | Not done | open point 3 |
| Code NOTE: leaders text after a match without a ball | Left, stated in `design.md` | - |
| Security WARN and NOTE: replay and bracket trust stored rows | Left for change 005, stated in `design.md` | - |

## Open points (none blocks)

1. AC-79 says "(unit)". Balls left and required rate are computed in `Board.tsx`, so no unit test covers them. Only balls left is checked in the browser. No test checks the required rate. The code uses the new overs and target.
2. After a reduction the match header still says the first number of overs "a side" (`Scorer.tsx:150`). The match card does the same (`app/page.tsx:24`). The board and scorecard show the new number.
3. "Reduce overs" and "End match" are turned off with no text that says why (`OversMenu.tsx`).
4. A new quota can leave no bowler who may bowl. The scorer can undo, reduce more, or end the match. `design.md` states this.
5. A match stopped after only a retirement (no ball) is counted by the leaders, but not by the career. AC-146 asks only for the career.
6. The boxes in `spec.md` are not ticked and its status is still Draft. `status.md` is not up to date. `security-report.md` and `security-review.md` are the same file.

## Git state

`git status` was clean before. The scratch test file was deleted. This report is the only new file.
