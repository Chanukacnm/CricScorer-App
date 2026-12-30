# Verification Report: 019-groups-and-knockout

**Verified:** 2026-12-30
**Model:** Sonnet 5.6
**Verdict:** PASS

Judged at commit a95c4ab (base `main`, 3dde6a7) against spec.md and security-requirements.md of 019. All 12 acceptance criteria and SR-34 pass. No test failed. All 3 WARN of the code review and the 1 WARN of the security review are fixed. I found no wrong team in the knockout and no break of the league or knockout format. One part of AC-125 has a weak unit test (open point 1).

## Test results

Full run on a95c4ab, started by the dispatcher. I did not start it. I read the logs. All are newer than the commit (commit 07:13:49, `.next/BUILD_ID` 07:14:12, logs 07:14:14 to 07:18:19).

| Log | Command | Result |
|-----|---------|--------|
| `unit.log` | `vitest run` | 19 files passed, 367 tests passed |
| `build.log` | `npm run build` | compiled, TypeScript finished, pages 12/12 |
| `check.log` | `npm run check` | typecheck clean, check-bundle OK (23 files), check-secrets OK (329), check-html OK (89) |
| `mobile.log` | Playwright, `mobile` (375 px) | 62 passed (3.5m) |
| `desktop.log` | Playwright, `desktop` (1280 px) | 62 passed (3.5m) |

Run by me:

| Command | Exit | Result |
|---------|------|--------|
| `npx vitest run lib/db/groups lib/domain/groups --maxWorkers=1` | 0 | 2 files, 72 tests passed |
| `npm run typecheck` | 0 | no errors |
| `specclaw-verify size .specclaw 019-groups-and-knockout` | 0 | 386 production lines, cap 400 (against origin/main 3dde6a7) |
| `git merge-base --is-ancestor 3dde6a7 HEAD` | 0 | 021 is in this branch |
| `curl` of `/tournament` and `/sw.js` on https://cricscorer-neon.vercel.app | 0 | HTTP 200 both |
| search of the live tournament JavaScript for "Swap two teams" | 0 | found |
| `vercel inspect cricscorer-neon.vercel.app` | 0 | production, Ready, created 2026-12-29 23:33:25 |

No build, server or browser run was made by me. No code was edited and nothing was committed.

## Acceptance criteria

| ID | Result | Evidence | How strong |
|----|--------|----------|------------|
| AC-25 | Pass | `lib/domain/groups.ts:17-36`; `groups.test.ts` "seedGroups": every 2 to 8 groups and every number up to 32 teams: all teams once, winners first by group letter, no first-round pair of one group; A1 v B2 and B1 v A2. | Strong. |
| AC-125 | Pass | `tournaments.ts:33-49`; `lib/db/groups.test.ts` "the settings": 0, 1, 9, NaN groups refused, too many or zero going through refused, locked with fixtures. `TournamentForm.tsx:115-116`; `e2e/groups.spec.ts` (refusal, field hidden for League). | Weak for "groups cannot change" and for "only for this format" (open points 1 and 2). |
| AC-126 | Pass | `GroupPicker.tsx`, `groups.ts:10-19`, `tournaments.ts:105-110`; unit "are refused while a team has no group or a group is too small" (no group, 1 team, fewer than go through); e2e: choose, reload, counts kept. | Strong. |
| AC-127 | Pass | `tournaments.ts:108-110`, `matchStore.ts:110-111`, `Wizard.tsx:37-38`; unit: exact pairs once and twice, other group refused; e2e: the team list has only the two teams of group A. | Strong. |
| AC-128 | Pass | `pointsTable.ts:35-49`, `PointsTable.tsx:26-42`; unit: the table is equal before and after knockout results; e2e: group B stays 0 points after a walk-over in the final. | Strong. A counted knockout match would change the tables, so the tests would fail. |
| AC-129 | Pass | `standings.ts:59-65`, `lib/domain/groups.ts:7-13`, `lib/db/groups.ts:33-38`, `Qualifiers.tsx`; unit `cut` (7 tables), "level is true only when nothing but the given order decides", "asks for level teams, and takes only a full answer"; e2e: question, refusal with no answer, then the final. | Strong. |
| AC-130 | Pass | `lib/db/groups.ts:30-32`, `knockout.ts:41-48,55`, `matchStore.ts:152`, `tournaments.ts:49-50`, `removeFixtures`; unit: in progress, broken table, second knockout, Undo, start, points refused; all possible again after removal; removal refused after a walk-over. | Strong. Removal after a live knockout match has no test here; it is the same status check. |
| AC-40 | Pass | `e2e/offline.spec.ts`: with the network off, groups, fixtures, one scored match, knockout, reload. Passed on both sizes. | Strong. |
| AC-41 | Pass | the logs and runs above | Strong. |
| AC-42 | Pass | 3dde6a7 (merge of 021, 12-29 23:32:58) is an ancestor. Production deploy 23:33:25. First 019 commit 12-30 02:57. Live checks above. The live browser run after the deploy was 61/61 on both sizes: the dispatcher told me this. I did not run it or see its log. | Good. |
| AC-58 (SR-16) | Pass | names are React text; check-html OK; e2e uses a name written as an image tag and finds no `img`; `cutOff` check with a 40-letter name on the group choice, the fixtures, the tables and the knockout at 375 px. | Good. See open point 3. |
| AC-62 (SR-20) | Pass | `package.json` and the lock file are not changed; check-secrets OK (it also reads `.specclaw/changes/`). | Strong. |
| SR-34 | Pass | see the next table | Strong. |

FR-17 (groups part), FR-18 (groups part), FR-19 (per group), FR-39 and FR-40 pass through the criteria above.

### SR-34, rule by rule

| Rule | Code | Unit test in `lib/db/groups.test.ts` |
|------|------|--------------------------------------|
| Tables are worked out inside the transaction; the page sends only the level answer | `lib/db/groups.ts:23-38` | "takes the best of each group..." |
| Only teams of the question, exactly as many as the free places | `groups.ts:33-35` | "asks for level teams..." (too few, too many, wrong group, unknown id, repeated id, question gone) |
| Broken table, group match in progress, second knockout refused | `groups.ts:30-32` | "is refused for a broken table...", first two tests |
| Group results and points do not change, no group match starts | `knockout.ts:41-48,55`, `tournaments.ts:49-50` | Undo, start and points tests |
| A group match has only teams of its group | `matchStore.ts:110-111` | "a fixture changes only to teams of its group" |
| A refused action writes nothing | each check is in a write transaction | `refused()` compares the rows and the outbox count; a failed write in the middle is tested |

## Review findings

| Finding | State |
|---------|-------|
| code review WARN 1 and security WARN: points can change after the knockout | Fixed (`tournaments.ts:49-50`). Test "the points can change until the knockout is made from them": all three values refused, nothing written, allowed after removal. |
| code review WARN 2: an old group comes back | Fixed (`tournaments.ts:56`). Test "a team of a removed group has no group, also when there are more groups again". |
| code review WARN 3: no test for head-to-head in `level` | Fixed (`standings.test.ts`, "level is true only when..."). The row below on head-to-head must be `level: false`. The three-team cycle that the review also asked for was not added. |
| NOTES of both reviews | Not changed. |

## League and knockout formats

They work the same. I read the diff, and the older league, knockout, fixtures and points table tests pass (unit and both browser sizes).

- A league is one group with all teams. Its matches have no group number. The new group lock does not apply to stage `league`.
- A knockout still uses `makeDraw`. Swap and "Remove all fixtures" behave as before.

Small changes that a user of these formats can see:
- The remove question now says "The dates, grounds and players of these matches are lost." (before: "Their dates, grounds and players are lost.").
- The lock message now lists "groups" too: "The format, groups, teams, overs and ball type cannot change...".
- The points table card has a little more space above it (`mt`).

## Edge cases of the spec

| Case | Result |
|------|--------|
| Groups of different sizes | Unit and e2e (3 and 2). |
| Three level teams for one or two places | Unit tests of `cut`. |
| Level teams that all go through or all go out: no question | Unit test of `cut` for "all go through" and "level, but not at the last place". |
| Fewer groups: teams of a removed group have no group | Unit test. |
| 2 groups with 1 team each: only a final | Unit and e2e. |

## Documents against the code

design.md matches the code. These words are not exact or not complete:

- spec.md FR-40 says the user makes the knockout when no group match is in progress. The page also waits for the first finished group match. Only design.md says this. The store itself allows a knockout with no result.
- proposal.md says "no two teams of one group in the first round". This is true for the first draw. "Swap two teams" can break it. design.md accepts this.
- review-report.md says "The notes are accepted, see design.md". design.md has only some of them. It does not have, for example, the old answer from a second tab, `syncLegacyMatch`, or a group match with no group number.
- tasks.md lists `lib/db/tournaments.test.ts` and `e2e/helpers.ts`. They did not change.

## Open points

None blocks the merge.

1. AC-125: no test fails if only the groups lock is removed. In `lib/db/groups.test.ts` the two refused saves with fixtures, `[3, 1]` and `[2, 1]`, both also change `qualifyPerGroup` (stored value 2). The code is correct (`tournaments.ts:44`). A case `[3, 2]` with enough teams, or `[4, 1]` against a stored `[2, 1]`, would test it. Found by reading; I did not change code to prove it.
2. AC-125 e2e: only "Number of groups" is checked as hidden, and only for League. The second field and the Knockout format are not checked. The code shows both fields only for groups.
3. The question for level teams was not tested with a 40-letter name in the browser (only group B, with shorter names). The CSS `.opts.pick button{overflow-wrap:anywhere}` covers it.
4. For 005: the server must check the SR-34 rules again (see security-review.md).

## After the verify

Problems 1 and 2 are closed: the unit test now changes only the groups or only the number that goes through, and the browser test checks both fields for both other formats. The wording in the documents is corrected. No app code changed after a95c4ab, only these two test files.
