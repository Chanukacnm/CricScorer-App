# Verification Report: 018-knockout

**Verified:** 2026-12-29
**Model:** Sonnet 5.6
**Verdict:** PASS

Judged at commit 71d6b72 against spec.md and security-requirements.md of 018. All 13 acceptance criteria and SR-32 pass. No test failed. I found no wrong winner, wrong place or wrong bye. AC-116, AC-117 and AC-119 say "unit + e2e", and some parts of them have only a unit test in the repo (see "How strong"). I checked those parts in a real browser with a temporary script. Some words in spec.md are not fully true (open point 1).

## Test results

Full run on 71d6b72 by the builder. I read the logs. All are newer than the commit (commit 13:47:03, `.next/BUILD_ID` 13:47:20, logs 13:47:21 to 13:50:46).

| Log | Command | Result |
|-----|---------|--------|
| `unit.log` | `vitest run` | 17 files passed, 291 tests passed |
| `build.log` | `npm run build` | compiled, TypeScript finished, pages 12/12 |
| `check.log` | `npm run check` | typecheck clean, check-bundle OK (24 files), check-secrets OK (296), check-html OK (82) |
| `mobile.log` | Playwright, `mobile` (375 px) | 60 passed (2.9m) |
| `desktop.log` | Playwright, `desktop` (1280 px) | 60 passed (2.9m) |

Note: `/tmp/e2e.sh` writes to the same file names. My rerun replaced `mobile.log` and `desktop.log` after I had read them. These two files now hold my 3 knockout tests, not the builder's 60.

Run by me:

| Command | Exit | Result |
|---------|------|--------|
| `npx vitest run --maxWorkers=3` | 0 | 17 files, 291 tests passed |
| `npx tsc --noEmit -p .` | 0 | no errors |
| `bash /tmp/e2e.sh knockout` | 0 | 3 passed at 375 px, 3 passed at 1280 px |
| `specclaw-verify size .specclaw 018-knockout` | 0 | 395 production lines, cap 400 (against origin/main e9659b2) |
| `curl https://cricscorer-neon.vercel.app/tournament` | 0 | HTTP 200 |
| `vercel inspect cricscorer-neon.vercel.app` | 0 | production, Ready, dpl_2yxE97Brdbgbr7Ad9MWkP78VdpHW |
| temporary browser script, 375 px, on the same build | 0 | all checks below passed |

The temporary script is outside the repo (scratchpad `verify018/probe.mjs`). It checked in the page:
- The format cannot change while there are fixtures.
- An open walk-over question closes when another tab starts the match. "Remove all fixtures" is then gone.
- Date and ground of the final can be set. After Undo of the semi-final they are kept, the final cannot be started, and after a new result they are still there.
- With 3 team names of 40 wide letters, the walk-over question, the tie question and the winner line have no cut text and no sideways scroll.
- With `overflow-wrap` turned off, the same cut-text check finds 26 parts. So the check can see the fault.

No code was edited and nothing was committed.

## Acceptance criteria

| ID | Result | Evidence | How strong |
|----|--------|----------|------------|
| AC-24 | Pass | `bracket.ts:22-48`; `bracket.test.ts` runs every n from 2 to 32: number of rounds, number of byes, byes only in round 1 and for the first seeds. | Strong. |
| AC-28 | Pass | `knockout.ts:23-37,81`, `matchStore.ts:155`; `knockout.test.ts` "the winner moves on" (place, round, walk-over); e2e tests 1 and 2. | Strong. |
| AC-116 | Pass | `TournamentForm.tsx`, `tournament/page.tsx`, `tournaments.ts` (format in the fixtures lock). e2e test 1: both formats offered, no points fields, no points table. Unit: knockout to league is refused with fixtures. | Good. The format lock has no e2e test in the repo (`fixtures.spec.ts` sees the message only after a change of overs). My script showed it works. |
| AC-117 | Pass | `knockout.ts:52-61`; `knockout.test.ts` "the draw" (each team once, redraw, refused after a start, all or nothing); `bracket.test.ts`; e2e test 1 (remove and draw again, all 3 teams shown). | Good. "Until the first match starts" has only a unit test. A walk-over also blocks removal (open point 1). |
| AC-118 | Pass | `Bracket.tsx` tie question, `bracket.ts:17`; unit: no next match before the choice; e2e test 2: question shown, no winner line before the answer, choose again. | Strong. |
| AC-119 | Pass | `knockout.ts:40-49`, `matchStore.ts:152`; unit: cannot start, same winner keeps all, other winner takes the place, players and toss cleared, refused after next start; e2e test 2: "Winner of match 1" and the refusal message with the score kept. | Good. "Keeps date and ground" and "cannot be started" have only unit tests in the repo. My script showed both. |
| AC-120 | Pass | `knockout.ts:70-74`; `knockout.test.ts`: walk-over taken back and refused after next start; tie choice taken back, changed and refused. | Strong. |
| AC-121 | Pass | `Bracket.tsx`, `globals.css`; e2e test 1 (bye text, "Winner of match 1"), test 2 (winner of tournament), test 3 (40 letter name, no cut text in walk-over question, winner line and walk-over page, `mobile` project). | Good. The tie question is not in the cut-text test. My script covered it. |
| AC-40 | Pass | `e2e/offline.spec.ts`: network off, knockout made, draw, reload, Final shows a team. Passed in the builder's two runs. | Strong. |
| AC-41 | Pass | the logs above and my reruns | Strong. |
| AC-42 | Pass | Production deployment created 2026-12-29 09:30:50, after the merge of 017 (e9659b2, 09:29:56). `live2/pr10-mobile.log` and `pr10-desktop.log` against the live URL: 57 passed each (09:34). First 018 commit 13:32. GET `/tournament` 200. | Good. |
| AC-58 (SR-16) | Pass | names are React text; e2e test 1 uses a name written as an image tag and finds no `img`; check-html OK | Strong. |
| AC-62 (SR-20) | Pass | no change to `package.json` or the lock file; check-secrets OK | Strong. |
| SR-32 | Pass | see the next table | Strong. |
| FR-18 (knockout part), FR-20, FR-37, FR-38 | Pass | through AC-24, 28, 117 to 120 | Good. See open point 1 for the words of FR-18. |

### SR-32, rule by rule

| Rule | Code | Unit test (also checks that nothing was written) |
|------|------|------------------------------------------------|
| The setup cannot change the teams | `matchStore.ts:110-111` | "the setup cannot change them..." |
| Start and walk-over only with decided teams | `matchStore.ts:112,130`, `knockout.ts:46-49,76` | Undo test (setup to live, walk-over); "a match that has not started takes no balls" |
| A result changes only while the next match has not started | `knockout.ts:41-44,70`, `matchStore.ts:152` | walk-over, tie and Undo of balls tests |
| The winner is one of the two teams | `knockout.ts:69`, `bracket.ts:41` | "...wrong winners are refused" |
| A walk-over takes no balls | `matchStore.ts:130` | "...a walk-over takes no balls" |

## Review findings

| Finding | State |
|---------|-------|
| review WARN 1: "broken bracket" error on each first draw | Fixed. `loadTournament` returns draw and matches from one transaction. e2e test 1 checks that there is no console error. |
| review WARN 2: walk-over question stays open | Fixed (`asking && m.status === 'scheduled'`). No test in the repo. My script showed it. |
| review WARN 3: long names cut off | Fixed (`overflow-wrap` on `h2` and `.hint`). |
| review WARN 4: weak 375 px check | Fixed: e2e test 3. The tie question is still not in it. |
| review WARN 5: archive test proved nothing | Fixed. A semi-final is finished after the archive, and no new match is made. |
| security WARN: `saveAction` could start a scheduled match | Fixed (`matchStore.ts:130`) and tested. The test match has no saved toss, but the test checks the message, so it fails if the line is removed. |
| NOTE: no schema test for `through` | Fixed. |
| NOTE: points reset on a format change; setup of a waiting match shows old teams | Not changed. design.md accepts both. |
| NOTE: walk-over message says "A match has started" (`tournaments.ts:100`); `chooseWinner` in an archived tournament; `syncLegacyMatch` has no rules (no caller); id not encoded in links | Not changed. |

## Edge cases of the spec

| Case | Result |
|------|--------|
| 2 teams: only a final; 3 teams: one bye; 5 teams: three byes | Unit tests. |
| Undo, then the same team wins: players and toss kept | Unit test. |
| Undo, then the other team wins: new team, players and toss cleared | Unit test. |
| Archived tournament: the match can be finished, nobody moves on | Unit test. |
| Bracket and matches do not agree: error, no bracket | Unit test and e2e test 3. One exception, see open point 1. |

## Open points

None blocks the merge.

1. Words in spec.md that are not fully true:
   - AC-117 says the draw can be removed "until the first match starts". A walk-over also blocks it, before any match has started. It works again after "Undo walk-over" (design.md says this).
   - FR-18 says "the teams change only by a new draw". The teams of a later match also change when an earlier result changes. It should say the draw cannot be edited.
   - FR-18 says date, time and ground "of every match with known teams stay editable". This is true only before the match starts, and not after a walk-over.
   - The edge case "the bracket and the stored matches do not agree: the page shows an error" is not true for a match that has not started and has other teams. That is on purpose (Undo), and design.md says so.
2. The format lock, "no removal after the first start" and "date and ground kept after Undo" have no e2e test in the repo.
3. On the setup page of a knockout match, the line "... The draw sets the teams." can show "Team 1 v Team 2" for a moment before the names load (`Wizard.tsx:40,115`). Seen with my script. No data is wrong.
4. For 005: the server must check the SR-32 rules again (see security-review.md).
