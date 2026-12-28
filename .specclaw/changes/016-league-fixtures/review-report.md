# Code Review Report: 016-league-fixtures

**Reviewed:** 2026-12-28
**Model:** Claude Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

7 findings: 0 BLOCK, 3 WARN, 4 INFO.

What was checked: the diff `main...specclaw/016-league-fixtures` without `.specclaw`, the spec, design, tasks, security requirements and context. Only `lib/db/tournaments.test.ts` was run (20 of 20 pass). Build, dev server and Playwright were not run, so the screen findings come from reading the code.

No bug was found in these areas:

- Round robin (`lib/domain/fixtures.ts`): correct circle method for odd and even counts, single and double. The largest round number is 62, and the schema allows 64.
- Transactions: make, remove, save setup and save tournament each check and write inside one transaction. So two tabs or two taps cannot make two sets, or remove a match that has started.
- Matches without a tournament: `cup` is not set, the wizard opens at the same step as before, and `saveSetup` runs no new rule for them.

## Findings

### [WARN] app/page.tsx:41 - Home is blank when there are only fixtures
**Problem:** The empty card shows only when `matches?.length === 0`. Line 29 now hides fixtures that have not started. Scenario: a new user makes two teams, one tournament and its fixtures, then opens Home. `matches.length` is more than 0, but `live`, `next` and `done` are all empty. Home shows only the two buttons, with no list and no text.
**Fix:** Decide the empty state from the three shown lists, not from `matches`.

### [WARN] components/tournaments/FixtureList.tsx:70-76 - Focus is lost on the remove confirm
**Problem:** "Remove all fixtures" (line 76) is taken out of the page when it is pressed, and nothing takes the focus. The same happens with "Keep fixtures" (line 74). When remove is refused, for example because a match started in another tab, line 37 closes the confirm and the focus is lost again. Only the success path (line 32) moves the focus. A keyboard or screen reader user starts again from the top of the page. NFR-6 applies. The archive confirm on the same page does this already, so the pattern is not new.
**Fix:** Focus the confirm group or "Keep fixtures" when it opens. Focus the "Remove all fixtures" button or the title when it closes, also after an error.

### [WARN] e2e/fixtures.spec.ts:85-87 - The Home check for hidden fixtures can pass with a broken feature
**Problem:** Team names on Home come from a second live query. Before it answers, a listed card shows "Unknown team v Unknown team". `toHaveCount(0)` for `/Goats/` passes at the first moment it is true. So it can pass even if Home lists the fixtures. It also passes on the blank Home of the first finding. The third test (line 459, one link for "Red Lions") does protect AC-112, so this is not a BLOCK.
**Fix:** Also save one normal match and wait for its card, then check that no fixture card is there. Or check the count of `a.mcard` after a known card is shown.

### [INFO] components/match-setup/XiStep.tsx:27 - "Add many names" fails for an archived team
**Problem:** Fixtures now offer archived teams of the tournament. `addPlayers` (`lib/db/repo.ts:249`) refuses an archived team. Scenario: an archived team with fewer than 2 players, "Add many names" shows only "The players could not be added. Please try again." A retry never works. "New player" does work, so the match can still be played.
**Fix:** Hide "Add many names" for an archived team, or say the reason.

### [INFO] components/tournaments/FixtureList.tsx:50-51 - A double tap on Make can open a fixture
**Problem:** The set is made once, so the data is correct. For a small league the list can show before the second tap. That tap can then land on a fixture card and open its setup. `Wizard.tsx` and `NamesBox.tsx` guard this case with `e.detail > 1`.

### [INFO] components/match-setup/Wizard.tsx:53 - A changed team can break the round robin with no notice
**Problem:** The spec allows a change of the teams of a fixture. But a user can set a pair that another fixture has already, or a team that plays already in that round. Nothing tells the user. The later points table will count these matches as they are.
**Suggestion:** Decide this before the points table change. A short warning is enough.

### [INFO] lib/db/tournaments.test.ts:660 - Some cases are not tested
**Problem:** No test covers a failure in the middle of `removeFixtures`, or a remove and a match start at the same time (spec edge case). The code is correct for both, because each runs in one transaction. AC-112 also asks that completed tournament matches are on Home, and no test checks that.

## Notes

- Scope: every changed file is in `tasks.md`.
- Size: the diff has 511 added lines with tests. `tasks.md` gives a cap of 400. Check this against the PR size rule.

## Verdict Rationale

The rules of the write path match SR-30, AC-110 and AC-111, and they are inside transactions. No wrong stored value and no data loss was found. The three WARN items are about the Home screen, focus and one weak test. They should be fixed, but they do not block the merge.
