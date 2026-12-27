# Verification Report: 003-tournaments

**Verified:** 2026-12-26
**Model:** Sonnet 5.6
**Verdict:** PASS

Judged at commit 06bfc5b against spec.md and security-requirements.md of 003. AC-1 (tournament part), 40, 41, 42, 58, 62, 102, 103, 104, 105, 106 and SR-29 are met. No test failed in the run on 06bfc5b. Some proofs are weaker than others, and reading the code found one small gap (open point 1).

## Test results

Full run on 06bfc5b by the main session. I read the logs. All are newer than the commit (commit 23:03:29, logs 23:04:58 to 23:09:49, `.next/BUILD_ID` 23:04:51). The tree was clean.

| Log | Command | Result |
|-----|---------|--------|
| `unit.log` | `npm test` (`vitest run`) | `Test Files 12 passed (12)`, `Tests 185 passed (185)` |
| `build.log` | `npm run build` (`next build`) | compiled, TypeScript finished, pages 12/12, `/tournament` and `/tournaments` listed |
| `check.log` | `npm run check` | typecheck clean, check-bundle OK (22 files), check-secrets OK (242), check-html OK (67) |
| `mobile.log` | Playwright, project `mobile` (375 px) | 51 tests, `51 passed (4.2m)` |
| `desktop.log` | Playwright, project `desktop` (1280 px) | 51 tests, `51 passed (3.6m)` |

No line in the two browser logs says failed, flaky or skipped.

An earlier run, finished at 23:01 before the last commit, had one desktop failure: `match-setup.spec.ts:160` passed the 30 s limit (49 passed, 1 failed). Its logs were then replaced by the run above.

Run by me, once each:

- `npx vitest run lib/db/tournaments.test.ts`: 1 file, 15 tests passed, exit 0.
- `npx tsc --noEmit`: exit 0.

I did not run the build, a server or Playwright.

## Acceptance criteria

Test names are from `e2e/tournament.spec.ts` (ok 47 to 51 at both sizes) and `lib/db/tournaments.test.ts`.

| ID | Result | Evidence | How strong |
|----|--------|----------|------------|
| AC-1 (tournament) | Met | "a tournament with new teams is kept after a reload". After reload: name, both dates, overs, ball type, all three points values, three team names; one card with 3 teams in the list. | Strong |
| AC-102 | Met | "wrong values are refused...". Exact message for 0 and 1 teams, empty and 61-character name, no start date, end before start, half end date, overs `0`, `51`, empty, `2.5`, tie points empty, `11`, `-1`, `x`. Name, overs and teams stay. Unit test refuses a 1-character name. | Good. Wrong values are tried for tie points only; win and no result use the same code (`POINTS`). A half start date is not tried. |
| AC-103 | Met | "edit changes details and teams, cancel changes nothing". Starts from non-default dates, ball type and points. After cancel the old name and team show. After save and reload: new name and overs, one team added, one out, the rest unchanged. | Good. After cancel, only the name and one team are checked. |
| AC-104 | Met | `addTeam` asserts `aria-pressed="true"` for each new team. In the AC-1 test the fields typed before are saved as typed. | Strong for complete values. See open point 1. |
| AC-105 | Met | "the list has the newest first...". Order New, Middle, Old; after archive two cards; "not found" for the archived address, no id and a wrong id. | Good. The list cards are checked for the year, not day and month. The end date on a card is not checked. |
| AC-106 | Met | Unit "a team archived after it joined can stay, but an archived team cannot be added". Edit keeps it; new and edit with an archived new team are refused, stored data equal before and after. | Strong |
| AC-40 | Met | `offline.spec.ts:41` (ok 11) and `:113` (ok 12) at both sizes. With the network off a tournament is made, its page reloaded, name and `Teams (2)` shown. `/tournament` is in `public/sw.js` `ROUTES`. | Strong. The browser restart test does not open `/tournament`. |
| AC-41 | Met | The table above. | Strong |
| AC-42 | Met | Saved `vercel inspect` output (scratchpad `insp.txt`): `dpl_7DPuv7PiLfXt9tdXd71L2qs3Wfyy`, production, Ready, alias cricscorer-neon.vercel.app, created 22:31:13; merge 2799983 is 22:29:49. Live runs: desktop 46 passed; mobile 44 passed, 2 over a time limit; `rerun.log` runs those two 5 times each, 10 passed. Live logs end 22:48; the first 003 code commit is 22:53:26. | Good. My judgement: the 2 failures are slowness, not a fault (only timeout and teardown messages, no failed assertion, and 10 of 10 on repeat). The inspect output does not show the git commit, so the link to 2799983 rests on the times and on the 015 tests passing live. I did not call Vercel or the live site. |
| AC-58 (SR-16) | Met | AC-1 test: the HTML name is the heading text and `main img` has count 0. No `dangerouslySetInnerHTML` (check-html OK, and my search). | Good. The list card text for that name is not asserted; by the code it is a React text child. |
| AC-62 (SR-20) | Met | No change in `package.json` or `package-lock.json`. check-secrets OK (242 files, tracked and new, so `.specclaw/changes/` is included). My own search there found only mentions of key prefixes. | Strong |
| SR-29 | Met | `saveTournament` checks all rules before the first write, in one transaction. Unit tests for: end before start, 1 and 33 teams, a team twice, unknown team, archived new team, short name, 51 overs, NaN points, bad date, archived or unknown tournament. Each compares tournaments, links and outbox count. A failing second write leaves nothing. 32 teams are accepted. | Strong |

## Spec edge cases

- ✅ Double tap on Create makes one tournament (e2e `dblclick`, one card). Not tested by touch.
- ✅ A team taken out and added again is in the list once (unit).
- ✅ Archived in another tab: the save is refused (unit). No browser test; by the code the open page changes to "not found".
- ✅ 2 and 32 accepted, 1 and 33 refused (unit, and e2e for 1).
- ⚠️ Two tournaments with the same name: no test. By the code there is no name check.

## Time limit in `e2e/match-setup.spec.ts`

`git diff main...HEAD` for this file is one added line, `test.setTimeout(60_000)`, with a comment. No assertion was removed or changed. The test took 21.3 s (mobile) and 15.2 s (desktop) in this run.

## Review findings

| Finding | State |
|---------|-------|
| WARN half typed date saved as none | Fixed (`validity.badInput` in `submit`; e2e). See open point 1 for a path the fix does not cover. |
| WARN archived chosen team blocks the form | Fixed (`chosen` is filtered by `teams`; e2e with two tabs). |
| WARN AC-103 test started from default values | Fixed. |
| WARN SR-29 archived team test did not check stored data (both reviews) | Fixed, for new and edit. |
| NOTE transaction not proven | Fixed (failing write test). |
| NOTE wrong field not marked or focused | Open. Only `setErr('')` was added; no `aria-invalid`. |
| NOTE focus lost around the team form | Fixed. Only the return to the Teams heading is asserted. |
| NOTE date and 61-character tests | Fixed. |
| Security NOTE: copy the allowed fields by name | Open. The only caller builds a fixed object. |
| Security NOTE: server must repeat the rules | Recorded for 005 in security-requirements.md. |

## Open points

None breaks an acceptance criterion.

1. **A half typed date is lost without a message after "New team" (found by reading the code, not reproduced).** The team form replaces the tournament form, so the date inputs are made again from state, which holds `''` for a half date. `badInput` is then false. On an edit, a half changed end date would be saved as no end date after this path. The field does look empty to the user.
2. A team made inside the form is kept when the tournament is cancelled. The tournament itself does not change.
3. Open review notes: wrong field not marked, and allowed fields not copied by name.
4. Weak or missing tests: see the "How strong" column.
5. Size: the diff without `.specclaw` is 603 added and 7 removed lines, tests included. tasks.md says about 350 with a cap of 400; without the two new test files it is about 330 added.
6. `status.md` and `state.json` in the change folder are not up to date (they show no build).
