# Verification Report: 016-league-fixtures

**Verified:** 2026-12-28
**Model:** Sonnet 5.6
**Verdict:** PASS

Judged at commit 1f5c9d7 against spec.md and security-requirements.md of 016. AC-23, 40, 41, 42, 58, 62, 107 to 112, SR-30, FR-18 (league part), FR-34 and FR-35 are met. No test failed. No real bug was found in the changed code. Some proofs are weaker than others (see the table and the open points).

## Test results

Full run on 1f5c9d7 by the main session. I read the logs. All are newer than the commit (commit 20:14:27, logs 20:15:10 to 20:19:04, `.next/BUILD_ID` 20:15:04). The tree was clean.

| Log | Command | Result |
|-----|---------|--------|
| `unit.log` | `vitest run` | 13 files passed, 222 tests passed |
| `build.log` | `npm run build` | compiled, TypeScript finished, pages 12/12 |
| `check.log` | `npm run check` | typecheck clean, check-bundle OK (22 files), check-secrets OK (258), check-html OK (71) |
| `mobile.log` | Playwright, `mobile` (375 px) | 55 tests, 55 passed (3.5m) |
| `desktop.log` | Playwright, `desktop` (1280 px) | 55 tests, 55 passed (3.6m) |

Run by me, once each:

- `npx vitest run lib/domain/fixtures.test.ts lib/db/tournaments.test.ts lib/db/matchStore.test.ts`: 3 files, 62 tests passed.
- `npx tsc --noEmit`: exit 0.

I did not run the build, a server or Playwright.

## Acceptance criteria

| ID | Result | Code | Test | How strong |
|----|--------|------|------|------------|
| AC-23 | Met | `lib/domain/fixtures.ts:9-23` | `lib/domain/fixtures.test.ts:7`, n = 2 to 32, single and double | Strong. Checks each pair once or twice, once each way round, no team twice in a round, and n-1 teams playing when n is odd. |
| AC-107 | Met | `components/tournaments/FixtureList.tsx:49-72`, `lib/db/tournaments.ts:67-80` | `e2e/fixtures.spec.ts:25` | Good. Single and double, rounds, resting team, reload. The reload is done for single only. |
| AC-108 | Met | `components/match-setup/TeamStep.tsx:25-37`, `components/match-setup/Wizard.tsx:33-38,62` | `e2e/fixtures.spec.ts:55` | Strong. Exact list of offered teams (a team outside the tournament is not there), no overs or ball input, saved values after reload, back to the tournament. |
| AC-109 | Met | `app/match/page.tsx:33-36`, `components/matches/MatchCard.tsx:12-13` | `e2e/fixtures.spec.ts:91` | Strong. Real start and scoring, "In progress", then the result text. |
| AC-110 | Met | `lib/db/tournaments.ts:83-89`, `FixtureList.tsx:74-80` | `lib/db/tournaments.test.ts:154`; `e2e/fixtures.spec.ts:25` and `:91` | Strong. Refused for live, completed and abandoned with nothing written. A failed remove writes nothing. The button is not there after a start. |
| AC-111 | Met | `lib/db/tournaments.ts:36-40` | `lib/db/tournaments.test.ts:178`; `e2e/fixtures.spec.ts:91` | Strong. Overs, ball type and three kinds of team change are refused. Name, start date and points are saved. |
| AC-112 | Met | `app/page.tsx:29,31,42-48` | `e2e/fixtures.spec.ts:55` (hidden), `:91` (live and completed are there) | Good. |
| AC-40 | Met | offline shell of earlier changes | `e2e/offline.spec.ts:41` (lines 89-91) | Fair. With the network off it makes the fixtures and opens one. It does not save or start that fixture offline. |
| AC-41 | Met | - | the logs above | Strong. |
| AC-42 | Met | - | `vercel inspect`: deployment dpl_4RJMakPhGbj6sHbu6LicVV89So5U, production, Ready, created 2026-12-28 11:54. Live browser logs: 51 passed at 375 px (11:57) and 51 passed at 1280 px (12:00). First task commit of 016: 20:01. | Good. The inspect log does not show the commit. That the deployment is commit 7167e68 comes from the main session. 7167e68 is the merge of 003 and is in this branch. |
| AC-58 | Met | `FixtureList.tsx:71`, `MatchCard.tsx:12` | `e2e/fixtures.spec.ts:25` (markup as a team name, no `img`); check-html OK | Good. The markup name is checked on the tournament page, not on Home or in the setup. Both show it as React text. |
| AC-62 | Met | no change to `package.json` or the lock file in the diff | check-secrets OK. It also scans `.specclaw/`. | Strong. |
| SR-30 | Met | `lib/db/matchStore.ts:94-101`, `lib/db/tournaments.ts:36-40,69-72,85-87` | `lib/db/matchStore.test.ts:167`; `lib/db/tournaments.test.ts:129,139,154,178`; `e2e/fixtures.spec.ts:154` | Strong. Each refusal in the list has a test that also checks that nothing was written. |
| FR-18 (league) | Met | `fixtures.ts`, `matchStore.ts:93` | AC-23, AC-108 | Good. Date, ground and teams can change until the start. |
| FR-34 | Met | `matchStore.ts:97-98`, `MatchCard.tsx` | AC-109, SR-30 | Good. |
| FR-35 | Met | `tournaments.ts:36-40,83-89` | AC-110, AC-111 | Good. |

## Review findings

| Finding (review-report.md) | State |
|----------------------------|-------|
| WARN: Home blank with only fixtures | Fixed (`app/page.tsx:42`). The line about Tournaments shows; `e2e/fixtures.spec.ts:55` checks it. |
| WARN: focus lost on the remove confirm | Fixed (`FixtureList.tsx:25-28,78`). Tests check the focus after make, on open and after "Keep fixtures". Not tested after "Yes, remove" or after a refusal; the code uses the same `close()`. |
| WARN: weak Home check | Fixed. The test now waits for the Tournaments line before it counts the cards. The line and the cards come from the same data. |
| INFO: missing tests | Added: failed remove, completed match on Home. A remove at the same time as a start has no test. |

The two test cases from the INFO note of security-review.md (outside team A, save for later on an archived tournament) are also added.

## Edge cases of the spec

| Case | Result |
|------|--------|
| 2 teams: one or two matches | Unit test for both. |
| 32 teams double: 992, all or none | 992 is checked for `roundRobin` only. All or none is one transaction, tested with 4 teams. |
| Archived team still gets fixtures and can play | Fixtures: unit test. Play: by reading the code only. |
| Fast double tap on Make | Unit test with two calls at once. |
| Match started in another tab during remove | Refused in one transaction. The started case is tested, not the two at once. |
| Archived tournament | Open and start are refused; unit and e2e. |

## Open points

None blocks the merge.

1. 992 fixtures were never stored or shown in a test. The speed of the page with that many is not known.
2. "Add many names" fails for an archived team, with a message that does not give the reason (`XiStep.tsx:27`, review INFO). "New player" works. No test plays a fixture with an archived team.
3. A user can change the teams of a fixture so that a pair plays twice, or a team plays twice in one round. Nothing says so. The spec allows the change. Decide before the points table.
4. A slow second tap on a Make button can open a fixture (review INFO). The data stays correct.
5. From reading the code: if a match starts in another tab while the remove confirm is open, the confirm disappears with no message. Nothing is removed.
6. The tournament rules for a fixture are only in `saveSetup`, not in `update` (security INFO). The sync server of 005 must check them again.
7. The diff adds 533 lines, about 210 without tests. tasks.md says "cap 400".
