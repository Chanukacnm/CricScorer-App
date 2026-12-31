# Verify report: 011-super-over

**Date:** 2026-12-31
**Commit:** a31ee7c
**Verified by:** an agent that did not write the change

**Verdict:** PASS

The code and the tests were read. The full test run was started by the main session on this commit. I read its result. I also ran one scratch test of the engine, and removed it after.

## Run result

| Step | Result |
|------|--------|
| `npm test` | exit 0, 475 of 475 tests passed |
| `npm run build` | done by the web server of the Playwright run |
| `npm run check` | exit 0: typecheck, bundle, secrets (426 files) and raw HTML (103 files) all OK |
| Playwright, 375 px (`mobile`) | exit 0, 80 passed |
| Playwright, 1280 px (`desktop`) | exit 0, 80 passed |

The 2 tests of `e2e/super-over.spec.ts` are part of these runs.

### Scratch engine check

I wrote a small super over scorer of my own and compared it with the engine after every step.

2910 random matches in two runs (sides of 2 to 6 players, main match of 1 or 2 overs): 91783 events added, 50580 balls, 2536 wides, 2518 no balls, 2628 free hit balls, 3409 retirements, 822 returns, 251 End innings, 2343 penalties (both sides, 582 of them in super overs) and 15173 undos.

Super overs: 702 starts in 557 matches. 68 matches had 2 or more, and up to 3 in one match. Undo took back a start 108 times.

Compared each time:
- batting side, total, wickets, legal balls and end of each innings;
- batters and bowler figures of each innings, at most 3 batters and 1 bowler in a super over;
- batters at the crease, bowler, free hit, retired hurt and waiting penalty runs;
- who can come in, who can bowl and when End innings is allowed;
- target, result text and winner;
- which events Undo removes;
- after a tie: `calc` of innings 1 and 2, `inningsScores` and `playerFigures` did not change (14823 checks).

A fourth batter (155 times) and a second bowler (86 times) as stored events were refused. All agreed.

## Acceptance criteria

Short names of the browser tests in `e2e/super-over.spec.ts`:
- **E1** (line 10): "a tie, two super overs and Undo, with the network off"
- **E2** (line 78): "the winner of a super over goes through in a knockout"

| AC | Result | Code | Test that asserts it |
|----|--------|------|----------------------|
| AC-19 (offer, winner is match winner, tie offers another) | Pass | `lib/domain/engine.ts:87`, `:171-176`; `components/scoring/Pad.tsx:32` | `engine.test.ts:406`, `:425`. E1, E2 |
| AC-80 (side that batted second first; 6 balls, 2 wickets or target) | Pass | `engine.ts:176`, `:302` | `engine.test.ts:406` (order, target passed), `:440` (2 wickets, 1 for 2 players), `:503` (wide and no ball are not legal balls, ends on the 6th) |
| AC-81 (shown apart, main figures do not change) | Pass | `Board.tsx:16`; `Scorecard.tsx:22`; `OversView.tsx:16` | `engine.test.ts:406` (`calc` of innings 1 and 2 the same). E1 (6 parts on scorecard and overs, main innings 4/0) |
| AC-82 (Undo across the start, tie comes back) | Pass | `lib/domain/actions.ts:139` | `engine.test.ts:490`. E1 ("Undo last super over start") |
| AC-150 (table counts the winner; NRR, leaders, career main innings only) | Pass | `lib/domain/standings.ts:22`; `lib/domain/leaders.ts:19` | `lib/db/pointsTable.test.ts:83`; `leaders.test.ts:45`; `career.test.ts:87`. Each also rebuilds the saved figures, or compares before and after |
| AC-151 (winner goes through; refused after the next start) | Pass | `lib/db/matchStore.ts:169-170` | `lib/db/knockout.test.ts:193`, `:217`; `groups.test.ts:126`. E2 |
| AC-152 (no stop, no reduce, Undo to tie, penalty in it only) | Pass | `engine.ts:125`, `:224-227`, `:248`; `actions.ts:114`; `MatchMenu.tsx:46` | `engine.test.ts:464`, `:480`, `:490`. E1 (no buttons in the menu) |
| AC-40 (offline) | Pass | static page and IndexedDB only | `e2e/offline.spec.ts:34`, `:161`. E1 plays both super overs and reloads with the network off |
| AC-41 (test, typecheck, build, e2e) | Pass | - | the run above |
| AC-58 (HTML as text) | Pass | team names are plain JSX text | `check-html` OK. E1 uses `<img ...>` as a team name and finds no image |
| AC-62 (dependencies and keys) | Pass | no change in `package.json` or `package-lock.json`; lock file is tracked; `.env*` is ignored | `check-secrets` OK (it reads `.specclaw/` too) |
| AC-94 (SR-27) | Pass | see SR-27 | see SR-27 |

## Security requirements

| SR | Result | Code | Test that asserts it |
|----|--------|------|----------------------|
| SR-27, start only after a tie | Pass | `engine.ts:173`; `actions.ts:121-123` | `engine.test.ts:406` (refused before the end and after a won super over), `:518` (a stored "tie" without two closed innings), `:533`, `:601` |
| SR-27, no innings 3 or later without the start | Pass | `engine.ts` (open innings check, and no event after a result) | `engine.test.ts:518` (after a tie, no start), `:602` |
| SR-27, 3 batters and 1 bowler | Pass | `engine.ts:105-107`, `:193`, `:203` | `engine.test.ts:448` (action and stored event) |
| SR-27, from the playing XI | Pass, see open point 1 | `engine.ts:184` | `engine.test.ts:518` (batters in a super over); the stored event cases for bowlers in innings 1 |

SR-16 is kept: names and results are shown as text.

## Edge cases

| Edge case | Result | Proof |
|-----------|--------|-------|
| Undo across a super over start | Pass | `engine.test.ts:490`; E1; the random check |
| No super over: the match stays a tie | Pass | `lib/db/knockout.test.ts:193` (tie stored, winner chosen) |
| Choice of who goes through, then a super over | Pass | `knockout.test.ts:193` (the choice is gone after Undo too) |
| Side with 2 players | Pass | `engine.test.ts:440`; the random check |
| Retired hurt: a third batter, never a fourth | Pass | `engine.test.ts:448`; E1 |

## Findings of the two reviews

| Finding | State | Proof |
|---------|-------|-------|
| Code WARN: paths without a test (career, group lock, wides, free hit, penalty) | Fixed | `career.test.ts:87`; `groups.test.ts:126`; `engine.test.ts:503` |
| Code NOTE: the button shows also when the save will be refused | Left, stated in `design.md` | open point 3 |
| Code NOTE: wrong sentence about an unfinished super over | Fixed | `design.md`, decision 3 |
| Code NOTE: same heading for a screen reader | Fixed | `Pad.tsx:52`, `:71`; E1 |
| Code NOTE: save that starts and finishes a super over had no test | Fixed | `knockout.test.ts:217` |
| Security WARN: replay trusted the word "tie" | Fixed for this change | `engine.ts:173`; `engine.test.ts:518` |
| Security NOTE: no limit on super overs | Left for change 005, stated in `design.md` | - |

## Open points (none blocks)

1. In a super over, the playing XI is tested for batters only. The bowler uses the same check, which is tested in innings 1.
2. The limits of 3 batters and 1 bowler are tested for the side that bats first in the super over. The random check covered both sides.
3. "Play super over" also shows when it will be refused (next knockout match started, or knockout made from the groups). The save is refused with the reason and nothing is written.
4. The replay still accepts a stored `result_override` that did not pass the schema (open from change 010, for change 005). It can no longer start a super over in an unfinished match.
5. The boxes in `spec.md` are not ticked and its status is still Draft. `status.md` is not up to date. `security-report.md` and `security-review.md` are the same file.

## Git state

`git status` was clean before. The scratch test file was deleted. This report is the only new file.
