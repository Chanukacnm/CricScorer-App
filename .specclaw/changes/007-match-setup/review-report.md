# Code Review Report: 007-match-setup

**Reviewed:** 2026-12-26
**Model:** Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

6 findings: 0 BLOCK, 4 WARN, 2 NOTE. Reviewed `git diff main -- lib components e2e` by reading only. No test, build or browser was run.

## Findings

### [WARN] lib/db/matchStore.ts:81-93 — Correctness
**Problem:** `saveSetup(..., 'live')` accepts a setup that cannot be scored. `assertMatchRules` allows every value that is "not chosen yet", and the status is not looked at. `saveSetup(null, {..., tossWinner: null, tossDecision: null}, 'live')` stores a live match. `readState` then has `first: null` and no events, so `firstSide` throws "cannot tell which team bats first" each time the match is opened. The same happens with a toss winner and no decision (`const toss = tossWinner && tossDecision ? ... : null`), or with empty XIs. The match cannot be repaired, because line 92 refuses any match that is not `scheduled`. AC-90 allows missing values only on a `scheduled` match. There is no screen caller yet, so no user can reach this today.
**Fix:** For `status === 'live'`, refuse a missing toss winner or decision, an XI with fewer than 2 players, and a missing captain or keeper. Add a unit test.

### [WARN] lib/db/repo.ts:116 (reached from lib/db/legacy.ts:281-286) — Correctness
**Problem:** The new rule also runs on `create('matches')` in `insertLegacy`, which the current New match form uses (`app/match/page.tsx:24`). `insertLegacy` reuses a squad player by name (`squad.find((x) => x.fullName === name)`). Scenario: "Ravi" was added to the squads of both Reds and Blues on the Teams screen. The user types Reds with Ravi against Blues with Ravi. Both XIs get the same id, and the form now answers "Could not create the match. A player can be only once in the two playing XIs." On main this match started. `migrateLegacy` uses the same path, so an old saved match with this case would not be moved. The refusal agrees with SR-23, but no test covers it on this path, and the message does not name the player.
**Fix:** Confirm that this is wanted. If it is, name the player in the message and add a test on `saveLegacyMatch`. For the migration, decide whether a second player row should be made instead.

### [WARN] components/scoring/Pad.tsx:16,44 — Correctness (usability)
**Problem:** On the "Opening batters" panel of the 2nd innings, `undoEvents` finds the last ball of the 1st innings and removes it together with the choices after it. Scenario: the scorer taps the wrong first opener, then taps Undo to take the choice back. The last ball of the 1st innings is removed too, and the screen goes back to the 1st innings. The button on this panel was "Undo last ball" on main and is now "Undo". The spec states this behaviour ("as before"), but before this change the scorer made no choice on this panel. So a wrong opener can only be corrected by scoring the last ball again.
**Fix:** At least keep the text "Undo last ball" when the next Undo removes a ball. Better: when the current innings has no ball and has a choice, remove only that choice.

### [WARN] components/match-setup/draft.ts:48-53 — Correctness
**Problem:** The `xi` step returns '' for two drafts that the save refuses. (a) `captain` or `keeper` is set but is not in `xi` (chosen, then the player was removed from the XI). (b) The same player is in both XIs. In both cases the user passes the XI step and the toss step, and the error appears only at Start.
**Fix:** `if (!d[k].xi.includes(d[k].captain))` (same for keeper), and check `new Set([...d.A.xi, ...d.B.xi]).size`. Add the two cases to `draft.test.ts`.

### [NOTE] lib/db/matchStore.ts:88-93 — Correctness
**Problem:** The second-tab guard works for start: the read and the write are in one `rw` transaction, so the second Start sees `live` and is refused. Two cases are not covered. A `scheduled` save over a `scheduled` match is last write wins, so a tab with an old draft can replace a newer XI and then start with it. Two calls with `id === null` (double tap) make two matches.
**Suggestion:** In change 014, disable the button while saving and keep the returned id. Pass the stored `rev` if silent overwrite matters.

### [NOTE] components/match-setup/draft.ts:35 — Correctness
**Problem:** `startsAt` is not checked by any step. A six digit year, which a date and time input accepts, gives "+0YYYYY-..." from `toISOString()`, and the schema refuses it at save with a raw row error.
**Suggestion:** Add a check with `shape.startsAt` in the `teams` step.

_D8: no divergence from design.md found. D9: the changed files under lib, components and e2e are all listed in tasks.md. `toDraft`, `toSetup`, `problem` and `saveSetup` have no screen caller yet; this is planned for change 014._

## Checked and found correct

- Match stored by the live version at the innings break: the two opener events are already stored, the scorer goes on at the bowler choice, and Undo removes the last ball with both openers.
- Match stored by M1 with no toss: `canUndo` keeps the first event. The `u` key works only when both batters and the bowler are chosen, so it cannot remove that first event. If such a call did happen, `replay` throws inside the `saveAction` transaction and nothing is written.
- `saveAction` and `markUndone` use the same `undoEvents`, so the screen and the database remove the same events.
- `SETUP_FIELDS` covers every field that `assertMatchRules` reads. Status and result updates skip the rules, so old rows can be finished.
- Time conversion in `draft.ts` uses the offset of the date itself, so a normal value comes back unchanged.
- `e2e/offline.spec.ts` and `readyToScore` can still choose the two openers and the bowler of the 2nd innings (3 choices, limit 4). This was checked by reading only.

## Verdict Rationale

No finding stops the merge: nothing loses or changes stored scores through a screen that exists today. The first and fourth findings are in code whose screen comes in change 014, and should be fixed before that screen calls it. The second and third can be seen by users now and need a fix or a clear decision.
