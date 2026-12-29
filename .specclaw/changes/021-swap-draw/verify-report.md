# Verification Report: 021-swap-draw

**Verified:** 2026-12-29
**Model:** Sonnet 5.6
**Verdict:** PASS

Judged at commit 9033d0a against spec.md and security-requirements.md of 021, with `main` at e6fbd24. All 8 acceptance criteria and SR-33 pass. No test failed in the full run. I found no way to store a wrong draw through the app. The security WARN is fixed. The code review WARN is fixed for actions in the same tab, but not when another tab does the action (open point 1). Some words in the documents are not fully true (open point 2).

## Test results

Full run on 9033d0a, started by the dispatcher. I waited for `full021.out.done` and read the logs. All are newer than the commit (commit 19:10:05, `.next/BUILD_ID` 19:10:55, logs 19:10:43 to 19:16:16). The working tree was clean after the run.

| Log | Command | Result |
|-----|---------|--------|
| `unit.log` | `vitest run` | 17 files passed, 294 tests passed |
| `build.log` | `npm run build` | compiled, TypeScript finished, pages 12/12 |
| `check.log` | `npm run check` | typecheck clean, check-bundle OK (23 files), check-secrets OK (309), check-html OK (83) |
| `mobile.log` | Playwright, `mobile` (375 px) | 61 passed (3.9m) |
| `desktop.log` | Playwright, `desktop` (1280 px) | 61 passed (3.1m) |

Run by me:

| Command | Exit | Result |
|---------|------|--------|
| `npx vitest run lib/db/knockout --maxWorkers=1` | 0 | 14 tests passed |
| `npm run typecheck` | 0 | no errors |
| `specclaw-verify size .specclaw 021-swap-draw` | 0 | 67 production lines, cap 400 (against origin/main e6fbd24) |
| `git merge-base --is-ancestor e6fbd24 HEAD` | 0 | 018 is in this branch |
| `curl` of live `/tournament` and `/sw.js` | 0 | HTTP 200 both; `sw.js` equals `e6fbd24:public/sw.js` (CR ignored) |
| search in the live JavaScript files of `/tournament` | 0 | "Make the draw" and "Walk-over in match" found; "Swap two teams" not found |

My first vitest run, at the same time as the full run, ran no test: "Timeout waiting for worker to respond". The second run, after the full run, passed.

No code was edited and nothing was committed.

## Acceptance criteria

| ID | Result | Evidence | How strong |
|----|--------|----------|------------|
| AC-122 | Pass | `knockout.ts:64-81`; `knockout.test.ts` "also when one has a bye..." checks the full new draw and the pairs, for a swap with a bye and a swap between two matches; e2e "two teams change places in the draw": bye team and a match team change places, the third team stays, also after reload. | Strong. |
| AC-123 | Pass | `knockout.ts:79`, `knockout.ts:32-35`; same unit test: date, ground, players and toss are set on two matches. The changed match keeps date and ground and loses players and toss. The other match keeps all of its setup. After the second swap it is cleared and keeps its ground. | Strong. |
| AC-124 | Pass | `knockout.ts:70-73`, `SwapTeams.tsx:11`, `FixtureList.tsx:88,98`; unit "is refused, and all or nothing is stored" compares all stored rows and the outbox count; unit "by their places..." for old teams after Undo; e2e: same match refused with message, second tab refused with "The draw has changed.", no button with 2 teams and after a walk-over. | Good. "No button while a match has started" (live) has no e2e test. The condition at line 88 covers it, and the refusal has a unit test. "Team not in the draw" has only a unit test; the page cannot send it. |
| AC-40 | Pass | `e2e/offline.spec.ts` "with the network off every page opens...": network off (line 43), 3 teams, draw, swap, reload, Final shows the other team. Passed on both sizes. | Strong. Before the swap the Final shows a different team, so a swap that is not saved fails the test. |
| AC-41 | Pass | the logs above | Strong. |
| AC-42 | Pass | `main` is e6fbd24 (merge of 018, 14:13); first 021 task commit b982a5a at 19:02. Live checks above. | Good. `public/sw.js` did not change in 018, so the equal `sw.js` alone does not show that 018 is live. The draw texts in the live files do. The live browser test after the deploy is as told by the dispatcher, I did not see its logs: 60/60 desktop, 59/60 mobile; the one failure was a test race, fixed in d23913b, then 6/6 passed. |
| AC-58 (SR-16) | Pass | names are React text (`SwapTeams.tsx:21`); e2e opens the form with a 40 letter name and a name written as an image tag, finds no cut or too wide part (`mobile` project) and no `img`; check-html OK | Strong. |
| AC-62 (SR-20) | Pass | no change to `package.json` or the lock file; check-secrets OK, it also scans `.specclaw/` | Strong. |
| SR-33 | Pass | see the next table | Strong. |
| FR-18 (teams of a knockout) | Pass | through AC-122 to AC-124 | Good. See open point 2. |

### SR-33, rule by rule

| Rule | Code | Unit test (all in "is refused, and all or nothing is stored") |
|------|------|------------------------------------------------|
| Reads tournament, draw and matches inside its own transaction | `knockout.ts:65-69` | - |
| Refuses an archived tournament | `knockout.ts:68` | line 129-130 |
| Refuses a tournament that is not a knockout | `knockout.ts:70` | line 131-133 (league) |
| Refuses when there is no draw | `knockout.ts:70` | line 122-123 |
| Refuses a draw that the user did not see | `knockout.ts:70` | line 125-128; also e2e with two tabs |
| Refuses when a match has started or has a result | `knockout.ts:72` | line 114-116 (walk-over), 118-119 (live) |
| Refuses a team not in the draw, or the same team twice | `knockout.ts:71` | line 108 |
| Refuses two teams that play each other | `knockout.ts:74` | line 109, both orders |
| A refused or failed swap writes nothing | all checks before the first write, one transaction | `refused()`; line 110-113 fails a match write after the seeds |

## Review findings

| Finding | State |
|---------|-------|
| review WARN: hidden swap form comes back after "Undo walk-over" | Fixed in the same tab (`FixtureList.tsx:42`). The e2e test fails without this line. **Not fixed** for actions in another tab, which the finding also named (open point 1). |
| security WARN: an old form changes the draw again | Fixed (`seen`, `SwapTeams.tsx:11`, `knockout.ts:70`). Unit test line 127-128 and the e2e two-tab part. |
| review NOTE: swap form can show on a league page | Not fixed (`FixtureList.tsx:88` does not check `knockout`). A submit writes nothing and now says "The draw has changed." |
| review NOTE: wrong message when the fixtures were removed | Fixed. |
| review NOTE: screen reader may miss the warning | Fixed (`aria-describedby`). No test. |
| review NOTE: hidden button not tested for a live match | Not changed. A 2 team e2e check was added. |
| security NOTE: new seed is the place in the draw, not the other team's stored seed | Not changed. Right while seeds are 1 to n, which `makeDraw` writes. |
| security NOTE: format not checked | Fixed and tested. The league in the test has no old seeds. |
| security NOTE: waiting match keeps old teams | No change needed. |

## Edge cases of the spec

| Case | Result |
|------|--------|
| 2 teams: no button | e2e. |
| Walk-over taken back, waiting match holds old teams: the bracket places count | Unit test. |
| Form open in two tabs: second swap refused | Unit test and e2e. |
| Match setup open in another tab during the swap: save refused | True only for a match whose teams changed (`matchStore.ts:111`). No test with a swap; SR-32 has a general test. |

## Open points

None blocks the merge.

1. An open swap form (also the "Remove all fixtures?" question) can still come back without a request. This is when **another tab** hides it: walk-over and "Undo walk-over", or remove the draw and make it again. `asking` stays `'swap'` and the form mounts again with empty lists, and `autoFocus` takes the focus. If the other tab changed the format to league, or saved only 2 teams before the new draw, the form shows where there is no button. A submit is then refused and nothing is stored. I found this by reading the code, I did not run it. A fix is to set `asking` to null when the button row is hidden, and to check `knockout && teams.length > 2` for the open form too.
2. Words in the documents that are not fully true:
   - design.md says `swapTeams` "exchanges the `seed` of the two teams". The code writes the place in the draw (`draw.indexOf(other) + 1`). This is the same only while the seeds are 1 to n.
   - spec.md, last edge case: "saving it is refused". Only when the teams of that match changed. The setup of a match that did not change can be saved.
   - spec.md FR-18 says the user "can swap two teams of the draw". Two teams of the same match are refused, so it needs 3 or more teams (AC-124 says this).
   - design.md does not say that every successful action closes the open form (added in 9033d0a).
   - review-report.md and security-review.md describe the code before 9033d0a (for example `swapTeams(id, one, two)`, old line numbers, "a swap from an old page is applied"). They do not say what was fixed.
3. `state.json` still says phase "build", and the change has no `status.md`.
4. For 005: the server must check the SR-33 rules again (see security-review.md).

## After the verify

The wording problems in `spec.md` and `design.md` are corrected, and the two reviews now say what was fixed. No code changed after 9033d0a.
