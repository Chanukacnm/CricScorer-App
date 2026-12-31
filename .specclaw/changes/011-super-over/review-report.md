# Code Review Report: 011-super-over

**Reviewed:** 2026-12-31
**Model:** Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

5 findings: 0 BLOCK, 1 WARN, 4 NOTE. Reviewed by reading `git diff main...HEAD` (commits d380a1e and 24da89d) and the code around it. No build or test was run. Nothing was checked in a browser.

No fault was found in these parts, by reading the code:

- A super over does not change the main match figures. `calc` works one innings at a time. `addPenalty` in a super over touches only super over innings. `s.revised` is used only for innings 1 and 2.
- The points table, net run rate, leaders and career leave super over innings out.
- The limits of 3 batters, 2 wickets (1 for a side of 2) and 1 bowler hold, also with retired hurt and retired out. No state was found where a batter is needed and none can be chosen.
- Undo before and after each start, in the first and a later super over.
- The status and result update in `saveAction`, and the knockout lock.
- The list of batters to choose from in the main innings is the same as before.

## Findings

### [WARN] lib/db/career.test.ts - Test quality (AC-150, AC-151, AC-80)
**Problem:** Some paths have no test. The code is correct for them by reading.
- AC-150 names the career. `spec.md` and `tasks.md` list `career.test.ts`, but it did not change. If the line `if (inn.so) return;` in `leaders.ts:19` were changed for the career only, no career test would fail.
- No test starts a super over for a tied **group** match after the knockout is made. It must be refused.
- No test ends a super over innings with a wide or a no ball in it. So "6 legal balls" is not proven for a super over. No test has a free hit in a super over.
- No test gives the batting side penalty runs in a super over.

**Fix:** Add one career test with a super over, one group lock test, and one engine test with a wide and a no ball in a super over.

### [NOTE] components/scoring/Pad.tsx:31 - Correctness of screen text
`{tie && <button className="btn pri" onClick={() => pad.act(startSuperOver)}>{inn.so ? 'Play another super over' : 'Play super over'}</button>}`

**Problem:** The button shows also when the super over will be refused. Example: two teams tie a group match and the knockout is already made. Or the next knockout match has started. The scorer presses "Play super over". The super over screen shows for a moment. Then the save is refused, and the screen goes back with an error. Nothing is stored wrongly. Undo works the same way today. Confirmed from the code.
**Suggestion:** No change is needed. If it confuses scorers, hide the button when `assertCanChange` would refuse.

### [NOTE] .specclaw/changes/011-super-over/design.md - Design adherence
"A super over that is not finished leaves the match tied."

**Problem:** This sentence is not exact. A started super over sets the match to `live` with no result. It is tied again only after Undo. Example: a group match is tied, the super over starts, and rain stops play after 3 balls. The points table does not count the match. "Make knockout" is refused because a match is in progress. The scorer must press Undo once for each ball and choice. The text in the More menu does say this. Confirmed from the code.
**Suggestion:** Change the sentence to "A super over that is not finished leaves the match in progress. Undo brings the tie back."

### [NOTE] components/scoring/Pad.tsx:56 - Screen readers
`<h2>{opening ? `Opening batters · ${T[inn.bat].name}` : 'Next batter'}</h2>`

**Problem:** After "Play super over", the button goes away. The new heading is the same as at the start of an innings. Only the board at the top says "Super over". A screen reader user at the pad may not know that the super over started. This is from reading the code only.
**Suggestion:** Add the innings name to this heading when `inn.so > 0`.

### [NOTE] lib/db/matchStore.ts:169 - Simplicity
`if (match.status !== status || ('add' in change && change.add.some((e) => e.kind === 'super_over_start'))) {`

**Problem:** The second half is for one save that both starts and finishes a super over. `startSuperOver` returns 1 event, and `MatchSaver` saves one action at a time. So the screen cannot make such a save. A start from a tie already changes the status from `completed` to `live`. No test reaches the second half. Confirmed from the code.
**Suggestion:** Keep it only if another writer of events is planned, for example sync. Else remove it.

## Verdict Rationale

There is no BLOCK finding. The acceptance criteria that were checked by reading are met, and the main match figures stay the same after a super over. The open points are missing tests and small matters of screen text and wording.
