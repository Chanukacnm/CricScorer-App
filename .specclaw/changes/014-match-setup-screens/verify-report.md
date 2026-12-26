# Verification Report: 014-match-setup-screens

**Verified:** 2026-12-26
**Model:** Sonnet 5.6
**Verdict:** PASS

Judged at commit 4b7a47e against spec.md of 014. All 11 criteria lines are met. The full run was on this commit, with no test failed. No open bug breaks a criterion. The open points are under Issues.

## Corrections to the earlier version of this report

The earlier version judged 6a98ae9. Three points in it were wrong or are now old.

- **`draft.test.ts` had never run.** `vitest.config.ts` collected only `components/**/*.test.tsx`, so `components/match-setup/draft.test.ts` was skipped. I did not notice this and named "unit tests" as evidence for AC-9. That evidence was not valid then. The 007 verify report quotes the same file for AC-9 and AC-70, and it did not run there either. Now it is collected, and unit.log shows 10 files and 150 tests (before: 9 and 144). The 10 files are all the test files in git, and the 6 new tests are the 6 in `draft.test.ts`.
- **The reason for the failed focus check was wrong.** I agreed that the second click of the double tap pressed "Start match". The main session probed the events: the toss step is shorter, the button moves, and the second tap lands on empty space. That takes the focus from the heading. I did not run the probe; it fits the log. So the old `dblclick` test did not prove the double tap guard, and the old Issue about focus staying on "Start match" is removed.
- **The order of upcoming matches is fixed** (`app/page.tsx:37-38`), with a new browser test.

## Quotes

- **AC-9** `match-setup.spec.ts`: `'Choose both teams.'`, `'Choose two different teams.'`, `for (const wrong of ['0', '51', ''])`, `'Choose at least 2 players for Red Lions.'`, `'Choose the captain of Red Lions.'`, `'Choose the wicket-keeper of Red Lions.'`
- **AC-10** `match-setup.spec.ts`: `decision: 'Bowl'`, `toContainText('Blue Bears · 1st innings')`, `` getByText(`${html} won the toss and chose to bowl`) ``
- **AC-70** `match-setup.spec.ts`: `await saved.click(); await expect(page.getByRole('heading', { name: 'Playing XI' })).toBeVisible();` then teams, overs, ball, ground and date are checked. `draft.test.ts`: `a stored match comes back as the same draft`.
- **AC-71** `match-setup.spec.ts`: `for (const p of ['Rita One', 'Rosa Two', 'Bea One', 'Bel Two']) await expect(page.getByText(p, { exact: true })).toBeVisible();`
- **AC-72** `match-setup.spec.ts`: `await expect(blue).toBeDisabled();`, `toHaveText(['Choose a team', 'Blue Bears', 'Red Lions'])`, `getByRole('button', { name: 'Bel Two' })).toHaveCount(0)`
- **AC-73** `match-setup.spec.ts`: after Back, `await expect(overs).toHaveValue('7');` and the captain and chosen players are still set.
- **AC-40** `mobile.log` and `desktop.log`: `43 passed`, both `offline.spec.ts` tests are `ok`.
- **AC-41** `unit.log`: `Test Files 10 passed (10)`, `Tests 150 passed (150)`; `build.log`: `Generating static pages ... (11/11)`; `check.log`: `tsc --noEmit` with no error; browser tests `43 passed` on each size.
- **AC-58** `check.log`: `check-html: OK (59 source files scanned, no dangerouslySetInnerHTML).`
- **AC-62** `check.log`: `check-secrets: OK (213 text files scanned, no key-shaped strings).`
- **SR-23** `Wizard.tsx:58`: `const id = await saveSetup(match?.id ?? null, toSetup(d), status);`

## Acceptance Criteria

- ✅ **AC-9:** Each listed case is refused with a message (`draft.ts:46-62`), in a browser test and in unit tests (`draft.test.ts`, run for the first time). Start now checks all three steps (`Wizard.tsx:70`).
- ✅ **AC-10:** The toss winner chose to bowl and the other team batted. The scorecard shows the toss line as text.
- ✅ **AC-70:** Save for later stores a `scheduled` match. It opens at the XI step with the same teams and details.
- ✅ **AC-71:** A new team and new players are used at once and are on the Teams and Players pages.
- ✅ **AC-72:** A chosen player is disabled on the other side. An archived team and an archived player are not offered.
- ✅ **AC-73:** Back and errors keep the typed values. All values are held in `Wizard` (`Wizard.tsx:30`).
- ✅ **AC-40:** Both offline tests pass at 375 px and 1280 px.
- ✅ **AC-41:** Unit 150 passed, typecheck clean, build passes, browser tests 43 passed on each size.
- ✅ **AC-58 (SR-16):** No `dangerouslySetInnerHTML`. A team name with HTML shows as text and runs nothing.
- ✅ **AC-62 (SR-20):** `package.json` and `package-lock.json` are unchanged. Lock file committed, `.env*` ignored, no key-shaped strings.
- ✅ **SR-23:** The wizard saves a match only through `saveSetup`. The rules were proven in 007.

**Spec edge cases**

- ✅ Player in both XIs: the button is disabled (`XiStep.tsx:20`) and the check refuses it (`draft.ts:55`).
- ✅ Squad with fewer than 2 players: the XI step says so and offers New player (browser test).
- ✅ Older match with no toss: no toss line (`Scorecard.tsx:10`). ⚠️ No test checks that the line is absent.
- ✅ Double tap on Start or Save for later makes one match (`busy`, `Wizard.tsx:56`; click count guard, `Wizard.tsx:108`). Save for later is tested with a double click. The guard on Start is tested with a click of `detail: 2` (`match-setup.spec.ts`), then the match is still "Not started". ⚠️ Not tested by touch.
- ✅ Two tabs: a started match is not overwritten (`matchStore.ts:92`, unit test). The last Save for later wins (`matchStore.ts:93`). ⚠️ No test saves for later twice.
- ✅ Team or player archived after the save: the team case is tested. ⚠️ The player case has no test. See Issues 1 and 3.
- ✅ Changing a team clears the toss (`Wizard.tsx:50`, browser test).
- ✅ Save for later needs two different teams and at most 15 players. It also refuses wrong overs, ground or date (`Wizard.tsx:110`), which the store cannot save anyway.

## The double tap test

The test now opens the toss step, checks that the heading has the focus, and sends a click with `detail: 2` to "Start match". Such a click would submit the form without the guard. Then "Save for later" must still work and the list must hold one saved and one live match. By reading the code, this test fails if the guard is removed. I did not remove it to try.

## Issues

No issue breaks an acceptance criterion.

1. **`Wizard.tsx:21-25`:** a player who was archived or left the squad is removed from the XI with no message. If 2 or more players, the captain and the keeper remain, Start makes the match with the smaller XI. `design.md` allows this, but the user is not told.
2. **`Wizard.tsx:108`, not verified:** the double tap guard uses the click count. No test on a real phone shows that a second touch tap has a count above 1. If a second tap does land on the next button, the guard stops the submit, but that button can take the focus.
3. **Missing tests:** save for later from two tabs, a player archived after the save, and no toss line on an old match.
4. **`app/page.tsx:26-34`:** the card of an upcoming match shows no date or ground, so two matches of the same teams look the same. A saved match cannot be removed. (Review NOTE 1.)
5. **Paperwork:** `reports/T50.md` gives no test output of its own and points to this report. The 007 verify report still names `draft.test.ts` as evidence; `design.md` of 014 records that it did not run.

## Review and security findings

- **Review WARN 1 (Start checked only the toss): fixed** (`Wizard.tsx:70`), with a browser test for an archived team.
- **Review WARN 2 (double tap starts the match): fixed for the start** (`Wizard.tsx:108`). A test sends the second click. See Issue 2.
- **Review WARN 3 (toss kept after a team change): fixed** (`Wizard.tsx:50`).
- **Review WARN 4 (schema error text for 16 players): fixed** (`draft.ts:40-43`, `Wizard.tsx:110`), with unit tests (now run).
- **Review WARN 5 (focus and error announcement): mostly fixed** (`Wizard.tsx:41-45`). Left, and reasonable: the same error twice with no change between is not announced again, and Cancel on New team or New player keeps the old error (`Wizard.tsx:92`).
- **Review WARN 6 (the one-tap start is gone): left, a product decision for the user.** Before, one tap on Start made a 10 over match with "Team 1" and "Team 2" and 11 ready players each. Now a new user makes two teams, then each player in a form, then captain, keeper and toss. For 11 a side that is 22 player forms. Default overs changed from 10 to 20. Load sample match is still on Home. This follows the spec.
- **Review NOTE 1 (upcoming list): partly done.** The order is fixed. The card is unchanged (Issue 4).
- **Review NOTE 2 (silent drop of a player): left** (Issue 1).
- **Review NOTES 3, 4, 5 (button names, selected state, naming): fixed.** Contrast was not measured.
- **Security review:** no findings. Its two observations are the same as Review WARN 1 and WARN 4.

## Test Results

Full run on 4b7a47e by the main session. I read the logs; they are newer than the commit (commit 16:50, logs 16:51 to 16:54).

```
unit.log     Test Files 10 passed (10), Tests 150 passed (150)
build.log    pages generated 11/11
check.log    typecheck clean, check-bundle OK, check-secrets OK (213), check-html OK (59)
mobile.log   (375 px): 43 passed
desktop.log  (1280 px): 43 passed
```

I also ran `npm run typecheck` once on this commit: clean. I did not run the build, Playwright or the unit tests.
