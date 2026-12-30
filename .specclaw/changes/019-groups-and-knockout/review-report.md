# Code Review Report: 019-groups-and-knockout

**Reviewed:** 2026-12-30
**Model:** claude-sonnet-5-6
**Verdict:** APPROVED_WITH_NOTES

## Summary

11 findings: 0 BLOCK, 3 WARN, 8 NOTE

Checks run: `npx vitest run lib/db/groups lib/domain/groups --maxWorkers=1` (2 files, 70 tests passed). Build, typecheck and Playwright were not run. No `reviews/` folder exists for this change.

No regression was found in the league or knockout formats from reading the code. Old league and knockout rows have `groups: 1` and `qualifyPerGroup: null`, so editing them is not blocked.

## Findings

### [WARN] lib/db/tournaments.ts:43 — Correctness (FR-40, SR-34)
`if (stored && (added.length > 0 || ... || row.groups !== stored.groups || row.qualifyPerGroup !== stored.qualifyPerGroup || details.overs !== stored.overs || details.ballType !== stored.ballType)) {`

**Problem:** `pointsWin`, `pointsTie` and `pointsNr` are not in this check. They can be changed after the knockout is made. The tables are worked out again with the new points, so their order can change. Example: a team with 2 ties and a team with 1 win and 1 loss change places when the tie points change. The knockout keeps the old teams. design.md says the lock is there because "otherwise the draw would not agree with the tables".
**Fix:** Refuse a change of points while knockout matches exist ("remove the knockout first"), and add a unit test. If the user wants this change to be allowed, write that in spec.md.

### [WARN] lib/db/tournaments.ts:76 — Correctness (spec edge case)
`const groups = Array.from({ length: tournament.groups }, (_, i) =>`
`teams.filter((t) => tournament.format !== 'groups_knockout' || groupOf.get(t.id) === i + 1)...`

**Problem:** When the number of groups is made smaller, the stored `groupNo` of the links is not cleared. It is only hidden. If the number is made larger again, the teams go back to the old group without a new choice. spec.md says "teams of a removed group have no group until the user chooses again". The stored rows also break the rule written for 005 in security-requirements.md: "the group number is 1 to `groups`".
**Fix:** In `saveTournament`, set `groupNo: null` on links where `groupNo > row.groups`. Add a unit test.

### [WARN] lib/domain/standings.ts:65 — Test quality
`return rows.sort(order).map((r, i) => ({ ...r, level: i > 0 && order(rows[i - 1], r) === 0 }));`

**Problem:** No test proves that head-to-head is part of `level`. In `standings.test.ts` the only new check of `level` is line 105, for a team with no matches. The tie test in `pointsTable.test.ts` has no head-to-head winner. `groups.test.ts` (domain) builds `level` by hand. If `level` used only points and net run rate, the scorer would be asked about teams that head-to-head has already separated, and these tests would still pass. FR-39 depends on this.
**Fix:** In the existing tests "head-to-head decides between level teams" and "with three level teams only the matches between them count", also expect `level: false` for the separated teams. Add a cycle of three teams that expects `level: true`.

### [NOTE] components/tournaments/FixtureList.tsx:45 — Simplicity, error behaviour (`wait` parameter)
`async function run(work, done = close, wait = true) { if (wait && working.current) return;`

**Problem:** A group choice skips the guard, but it still shares `working` and `busy`. The first call to finish sets both to false while another call can still be running. I found no wrong data from this, because the store transactions run in order and check the rules again. Also, when a group choice fails, `close()` at line 57 moves focus from the select to the section title. The message for a failed group choice or knockout is "The fixtures could not be saved", which names the wrong thing.
**Suggestion:** Let `GroupPicker` call `setGroup` with its own small error state, or count the running calls. Then the `wait` parameter is not needed.

### [NOTE] components/tournaments/GroupPicker.tsx:16 — Accessibility
`value={groups.findIndex((ids) => ids.includes(t.id)) + 1 || ''}`

**Problem:** The select shows the stored value only. `run` calls `setBusy(true)` before the store has the new value, so the select can show the old value for a moment. With arrow keys on a closed select, a fast second key press can start from the old value.

### [NOTE] components/tournaments/Qualifiers.tsx:17 — Races between tabs
`chosen = picked.filter((id) => cuts.some((c) => c.level.includes(id)));`

**Problem:** If another tab changes a result so that the question gets one more team, an earlier answer that still fits is accepted. The scorer may not have seen the new question. The live query updates the page quickly, so the time window is very small. Old answers that no longer fit are correctly refused.

### [NOTE] components/tournaments/FixtureList.tsx:112 — Correctness
`{knockout && draw.length > 2 && <button ... onClick={() => setAsking('swap')}>Swap two teams</button>}`

**Problem:** In a grouped knockout, a swap can make two teams of one group meet in the first round. design.md allows the swap and AC-25 is only about the first seeding, so this is not a breach. Neither the page nor the form says that this happens.

### [NOTE] lib/db/matchStore.ts:113 — Error behaviour
`if (status === 'live') await assertReady(stored);`

**Problem:** While the knockout exists, an unplayed group match still shows "Set up". The user goes through all three steps and is refused only at "Start match". The data is safe.

### [NOTE] lib/domain/standings.ts:24 — Level-team rules (rule from before, now decides who qualifies)
`const nrrKey = (x: Standing) => Math.round((x.nrr ?? 0) * 1e9);`

**Problem:** A team with no counted match has net run rate 0. It ranks above a team on the same points that played and lost (negative rate), and no question is asked. It is also "level" with a team whose rate is exactly 0. Separately, head-to-head is not applied again inside a smaller group that is still level after the first count. The scorer is asked in that case. Tell the user about the first point, because unplayed group matches are allowed.

### [NOTE] e2e/groups.spec.ts:28 — Test quality (AC-125, AC-130)
`await expect(page.getByLabel('Number of groups')).toHaveCount(0);`

**Problem:** The e2e test checks that only one of the two fields is hidden, and only for League. `lib/db/groups.test.ts` changes `groups` and `qualifyPerGroup` together in one case (`[3, 1]`), so the groups lock is not tested alone. AC-130 "removed until its first match starts" is tested with a walk-over only, not with a live knockout match.
**Suggestion:** Also check the second field, and the Knockout format.

### [NOTE] app/globals.css:152 — Scope
`.pickgroup label{margin:0;overflow-wrap:anywhere}.pickgroup select{width:auto}`

**Problem:** `app/globals.css` and `e2e/fixtures.spec.ts` changed but are not in any `Files:` list in tasks.md. tasks.md lists `lib/db/tournaments.test.ts` and `e2e/helpers.ts`, which did not change. The changes are small and belong to this work.

## Acceptance criteria

| AC | Result from reading |
|----|---------------------|
| AC-25 | Met. Tested for all 2 to 8 groups up to 32 teams. |
| AC-125 | Met. Small test gaps (NOTE). |
| AC-126, AC-127 | Met. |
| AC-128 | Met. The unit test would fail if knockout walk-overs were counted. |
| AC-129 | Met. Head-to-head part of `level` is not tested (WARN). |
| AC-130 | Met for results and match start. Points values are not locked (WARN). |
| AC-40, AC-58, SR-34 | Tests are present. The Playwright ones were not run in this review. |
| AC-41, AC-42, AC-62 | Not checked here. |

Production lines changed are close to 390, inside the cap of 400. No new dependency. Apart from the findings above, the documents match the code.

## Verdict Rationale

No security problem, data loss or breach of the design was found. The knockout is made inside one transaction from tables that are worked out again, and the lock on group results holds for undo and for match start. The two correctness warnings (points can change after the knockout, and old group numbers come back) are small fixes and should be done before the PR. The third warning is a missing test for the rule that decides when the scorer is asked.


## After the review

- WARN 1 (points can change after the knockout), WARN 2 (an old group comes back) and WARN 3 (no test for head-to-head in `level`): fixed, each with a unit test.
- The notes are accepted. The important ones are in `design.md`; the others concern a very short moment on the page and store nothing wrong. The files missing in `tasks.md` are added.
