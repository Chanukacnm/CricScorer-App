**Verdict:** PASS

All acceptance criteria pass. One mobile browser test failed in the first run. The full mobile set was run again on the same commit and build, and 68 of 68 passed. The first failure stays open as "flaky under load" (see below).

# Verify report: 022-fielders

**Commit tested:** c688f787947e15695d6bd434f1c1589f2ad71d4d (branch specclaw/022-fielders, compared with main)

## Numbers of the run

The verifier did not start this run. The numbers are from `full022.out`, `unit.log`, `check.log`, `build.log`, `mobile.log` and `desktop.log`.

- Unit: 391 of 391 passed, 21 test files, exit 0.
- Check (typecheck, check-bundle, check-secrets, check-html): exit 0. 363 text files scanned, no key-shaped strings. 95 source files, no `dangerouslySetInnerHTML`.
- Build: compiled, 12 of 12 static pages.
- Browser, desktop 1280 px: 68 of 68 passed.
- Browser, mobile 375 px, first run: 67 passed, **1 failed** (`mobile.log`).
- Browser, mobile 375 px, second run, two shards with 2 workers each: 34 of 34 (`re1.log`) and 34 of 34 (`re2.log`). The verifier compared the test names: the two shards hold the same 68 tests as the first run.
- The failed test alone, 10 times (`rep.log`): 10 of 10 passed.

The second mobile run and the repeat were also not started by the verifier. No source file changed between the runs (same HEAD; only this report is new).

All 4 tests of `e2e/wicket.spec.ts` ran and passed on both sizes (on mobile in both runs). The test logs do not list unit test names. The unit evidence rests on 391 of 391 passed, and the named unit test files have no `.skip`, `.only` or `.todo`.

## Acceptance criteria

- AC-12: pass — WicketPanel.tsx:11-15, 43-55; actions.ts:17-21; wicket.spec.ts:17 "each wicket keeps its fielder..." checks `c <b>Bri</b> Field b Bel Bowler`, `c & b Bel Bowler`, `st †Bea Keeper b Bel Bowler`, `run out (Bel Bowler)` (both sizes); engine.test.ts:91 "names the fielder".
- AC-13: pass — wicket.spec.ts:69 "the non-striker is run out on a wide after one run": total 2/1, extras 2 (wd 2), the right batter faces and is out (both sizes).
- AC-74: pass — WicketPanel.tsx:14-15, 59 (nothing chosen: button disabled; only the keeper is chosen in advance, for stumped); actions.ts:45 (no keeper is added by playBall); engine.test.ts:97 "never guesses a fielder..."; wicket.spec.ts:17 (caught and run out need a choice), :88 "a stumping can be stored without a fielder" (both sizes).
- AC-136: pass — WicketPanel.tsx:13 (bowler not in the list), actions.ts:32 (refused); actions.test.ts:264 "takes a fielder only where there is one, and the bowler only for a run out"; wicket.spec.ts:17 (caught list) and :101 "a keeper who bowls is not offered for a stumping" (stumped list) (both sizes).
- AC-40: pass — wicket.spec.ts:17 scores all four wickets with the network off, reloads and reads the scorecard (both sizes). The test turns the network on again only when the browser context ends.
- AC-41: pass — unit, typecheck and build pass; desktop 68/68; mobile 68/68 in the second run (`re1.log`, `re2.log`). The first mobile run had one failure (see below).
- AC-42: pass, by the dispatcher's report — 020 is live and was tested by the dispatcher on 2026-12-30 (PR 14). The verifier checked only git: PR 14 was merged (0df286c, 12:15) before the first 022 commit (7884345, 14:50). The verifier did not open the live URL.
- AC-58: pass — WicketPanel.tsx:32, 50 (names are JSX text); check-html OK; wicket.spec.ts:17 shows `<b>Bri</b> Field` as plain text in the panel and scorecard (both sizes).
- AC-62: pass — no change in `package.json` or `package-lock.json` against main; check-secrets OK (it scans all tracked and new files, so also `.specclaw/changes/`).
- AC-91: pass — every clause of SR-24 is below. Checked for the action (actions.ts:42-48) and again at save (matchStore.ts:146), inside one transaction before any write.

## SR-24, clause by clause

| Clause | Where refused | Unit test |
|---|---|---|
| Fielder outside the bowling XI | action actions.ts:46; save by replay engine.ts (toBall, "not in the playing XI") | matchStore.test.ts:120 (save); actions.test.ts "fielder must be in the bowling side" |
| Fielder is the bowler of a caught or stumped | actions.ts:32 | matchStore.test.ts:120 (caught); actions.test.ts:264 (both) |
| Fielder on a dismissal that has none | actions.ts:31 | matchStore.test.ts:120; actions.test.ts:264 |
| Player out not at the crease | actions.ts:44 and :29; save by actions.ts:29 (not run out) and by replay (run out) | matchStore.test.ts:120 |
| Non-striker out, not a run out | actions.ts:29 | matchStore.test.ts:120; actions.test.ts:257 |
| Dismissal not allowed on wide, no ball, bye, leg bye | actions.ts:28 with :20-22 | actions.test.ts:250 (every pair); matchStore.test.ts:120 (no ball); actions.test.ts:272 |
| Runs with a dismissal other than run out | actions.ts:30 | matchStore.test.ts:120; actions.test.ts:257 |
| Balls stored before still replay | replay does not call refuseWicket; save checks only new rows | matchStore.test.ts:140 "opens, scores and undoes a match with an older wicket that is refused now" |

The free hit is not part of this change (it stays in 008).

## Edge cases

- Another way to get out clears the fielder: pass — WicketPanel.tsx:23; wicket.spec.ts:17 (caught, run out, caught), :88 (the same way again keeps the choice).
- Stored keeper is the bowler: pass — wicket.spec.ts:101.
- No keeper stored: pass by code reading only (WicketPanel.tsx:14 finds no player, so nothing is chosen). No test.
- Team of 2 players, only the other player for caught: pass by code reading only (WicketPanel.tsx:13 removes the bowler). No test.
- Match from before this change keeps its wicket text: pass — engine.test.ts:103 "keeps the version 1 text when no fielder is stored"; matchStore.test.ts:140.

## Open point: the failed test in the first mobile run (flaky under load)

- Test: `e2e/players.spec.ts:206` "a player name with HTML shows as text (SR-16)".
- First run: mobile 67 passed, 1 failed; desktop 68 passed. Second run: mobile 68 passed (34 + 34). Repeat of this test: 10 of 10.
- The trace shows that opening the page, the click and the fill were fast (under 0.5 s each). Then the heading was not found for 5 s. The page snapshot shows the form still open, "Create player" disabled and "Loading players…". So the save and the player list had not finished. The name was not shown wrongly.
- After the test, closing the browser took about 32 s. Closing the browser context itself was fast (19 ms).
- This branch changes no player page and no player test.
- Likely cause: the computer was stuck for some time, and the first opening of IndexedDB (the database inside the browser) took more than 5 s. This fits the trace, but it is not proven. The trace does not show the database opening itself. A real slow first open in the app is not fully ruled out.
- If this test fails again, look at how long the database takes to open.

## Other open points

1. No test for "no keeper stored" or for a team of 2 players.
2. `state.json` still says phase "tasks" and has no build or verify entry.
3. The security review notes that `appendEvent` (used for old-format matches) does not run the wicket rules. 005 must run them on the server.
