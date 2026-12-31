# Verify report: 009-retire-and-penalty

**Date:** 2026-12-31
**Commit:** f08d67e
**Verified by:** an agent that did not write the change

**Verdict:** PASS

The code and the tests were read. The full test run was started by the main session on this commit. I read its result and logs. I also ran one scratch test of the engine, and removed it after.

## Run result

| Step | Result |
|------|--------|
| `npm test` | exit 0, 436 of 436 tests passed (23 files) |
| `npm run build` | finished, all pages prerendered |
| `npm run check` | exit 0: typecheck, bundle, secrets (409 files) and raw HTML (102 files) all OK |
| Playwright, 375 px (`mobile`) | exit 0, 76 passed |
| Playwright, 1280 px (`desktop`) | exit 0, 76 passed |

The 2 tests of `e2e/match-menu.spec.ts` ran and passed at both sizes. The logs show no flaky or skipped test.

### Scratch engine check

3000 random matches (sides of 2 to 5 players, 1 to 3 overs): 55444 balls, 8316 retirements, 2303 returns, 7610 penalties, 924 End innings, and many undos. 2960 matches reached a result.

After every step, in every innings:
- total, wickets and legal balls of `replay` and `calc` were equal;
- batter runs + extras + penalty runs was the total;
- batters out, fall of wickets and wickets were the same count;
- runs in the overs were the total without penalty runs.

An undo of the last action gave back the exact state before it (8829 times). A batter screen never had no one to offer. All passed.

## Acceptance criteria

Short names of the browser tests in `e2e/match-menu.spec.ts`:
- **E1** (line 30): "retire batters and End innings, with the network off"
- **E2** (line 82): "penalty runs for each side, in both innings"

| AC | Result | Code | Test that asserts it |
|----|--------|------|----------------------|
| AC-14 (hurt is no wicket and can return, out is a wicket) | Pass | `lib/domain/engine.ts:149-156`, `:130`, `:253-255`; `actions.ts:59` | `engine.test.ts:154` "retired hurt is no wicket, and the batter can come back", `:170` "retired out is a wicket for nobody" |
| AC-15 (penalty: 5 to extras and total, no ball) | Pass | `engine.ts:158-163`, `:195`, `:322` | `engine.test.ts:233` "add 5 to the batting side, and to no ball, over, bowler or partnership" |
| AC-14, 15 (menu) | Pass | `components/scoring/MatchMenu.tsx`, `Pad.tsx:60-61`, `Scorecard.tsx:31`, `:43` | E1 (scorecard "retired hurt", "not out", "retired out", fall of wickets, Undo). E2 (extras line with "penalty 5", Undo) |
| AC-76 (only hurt left; nobody left) | Pass | `engine.ts:91`, `:166-169`, `:221`; `actions.ts:94-97`; `Pad.tsx:46-54` | `engine.test.ts:197` "the last pair", `:211` "the innings ends by itself". E1 |
| AC-77 (penalty to the bowling side) | Pass | `engine.ts:161-162`, `:228-230` | `engine.test.ts:244` (starts the next innings), `:253` (raises the target, ends the match), `:265` (only level), `:271` (waiting runs end the match). `matchStore.test.ts:91`. E2 |
| AC-143 (figures and net run rate) | Pass | `leaders.ts:20`, `engine.ts:224`, `standings.ts:15` | `leaders.test.ts:68`, `standings.test.ts:82` |
| AC-144 (replay refuses) | Pass | `engine.ts:151`, `:130`, `:167` | `engine.test.ts`, list of refused events before line 337 (retire not at the crease, retired out comes in again, three early End innings). `matchStore.test.ts:121` (nothing written) |
| AC-145 (Undo names what it removes; no number keys with the menu) | Pass, see open point 1 | `Pad.tsx:19-22`, `:112`; `Scorer.tsx:125` | E1 (keys `4` and `u` do nothing; "Undo last retirement", "Undo last end of innings"). E2 ("Undo last penalty") |
| AC-40 (offline) | Pass | static page and IndexedDB only | `e2e/offline.spec.ts` (all routes, full match, browser closed and opened again). E1 scores with the network off |
| AC-41 (test, typecheck, build, e2e) | Pass | - | the run above |
| AC-58 (HTML as text) | Pass | `MatchMenu.tsx` and the other changed screens use plain JSX text | `check-html` OK. The `<img ...>` name tests (for example `match-setup.spec.ts:63`) passed |
| AC-62 (dependencies and keys) | Pass | no change in `package.json` or `package-lock.json`; `.env*` is ignored; `design.md` says no new dependency | `check-secrets` OK |

## Edge cases

| Edge case | Result | Proof |
|-----------|--------|-------|
| All batters retired hurt with no one left | Pass, by the rule of AC-76 | The innings does not end by itself here. The scorer brings one back or taps End innings. Undo brings the innings back. `engine.test.ts:197`, E1. See open point 2 |
| Target reached with penalty runs | Pass | `engine.test.ts:253`, `:271`; `matchStore.test.ts:91`; E2 |
| The last pair: one batter retires hurt | Pass | `engine.test.ts:197` |
| Retirement before the first ball keeps the batting order | Pass | `engine.test.ts:182` |
| Match that ends without a ball is saved | Pass | `matchStore.ts:51`; `matchStore.test.ts:110` |

## Findings of the two reviews

| Finding | State | Proof |
|---------|-------|-------|
| Code WARN: main screen Undo did not name a penalty or retirement | Fixed | `Pad.tsx:21`, `:112`; E2 |
| Code WARN: paths without a test | Fixed, one small part open | E1 (`u`), E2 (note cleared), `engine.test.ts:265`. No test checks that a chosen extra is cleared when the innings ends |
| Code NOTE: screen reader, Retire batter reason | Reason text added (`MatchMenu.tsx`). Focus is not moved, stated in `design.md` | - |
| Code NOTE: long names at 375 px | Fixed in `app/globals.css`. No test uses a long name in the menu | - |
| Code NOTE: More only between balls | More is now also on the bowler screen; E2 | - |
| Security WARN: a match without a ball could not be saved | Fixed | `matchStore.test.ts:110` |
| Security NOTE: replay trusts the event schema | Left for change 005, stated in `design.md` | - |

## Open points (none blocks)

1. On the "Score this ball" screen the button says only "Undo" when the last action is a ball or a choice (`Pad.tsx:21`). `design.md` states this. A strict reading of AC-145 would name these too.
2. The first edge case in `spec.md` says "innings ends". The code follows AC-76: the scorer chooses. The spec line can be made clearer.
3. "Projected" on the board uses the total with penalty runs (`Board.tsx`). Penalty runs are then scaled up with the run rate. With no legal ball it shows 0 while the score is 5.
4. No browser test reads the scorecard of an innings that started with waiting penalty runs. The unit test `engine.test.ts:244` checks the figures.
5. The replay accepts a retirement when the other end is empty. The actions do not allow it (`actions.ts:82`). AC-144 does not ask for it.
6. `security-report.md` and `security-review.md` are the same file. `status.md` is not up to date, and the boxes in `spec.md` are not ticked.

## Git state

`git status` was clean before. The scratch test file was deleted. This report is the only new file.
