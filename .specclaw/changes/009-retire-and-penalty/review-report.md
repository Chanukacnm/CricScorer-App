# Code Review Report: 009-retire-and-penalty

**Reviewed:** 2026-12-31
**Model:** Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

6 findings: 0 BLOCK, 2 WARN, 4 NOTE. Reviewed by reading `git diff main...HEAD` (commit d1a86ca). No build or test was run. Nothing was checked in a browser.

No fault was found in the totals, wickets, legal balls, replay, undo, match result or career figures. One part of AC-145 is not met on the main scoring screen.

## Findings

### [WARN] components/scoring/Pad.tsx:108 - Correctness (AC-145, design adherence)
`<button onClick={pad.undo} disabled={!canUndo}>Undo</button>`

**Problem:** AC-145 says "Undo names what it removes", and `design.md` says "Its button now names what it removes". The new name is used on the batter, bowler and result screens only. The main "Score this ball" screen still says "Undo". Example: both batters are in, the scorer taps More, then a team for 5 penalty runs. The main screen comes back. The button says "Undo", not "Undo last penalty". The same happens after a retired batter is replaced. Confirmed from the code.
**Fix:** Use `undoText` on this button too (show "Undo" only when `canUndo` is false). Check `press(page, 'Undo')` in the older e2e tests.

### [WARN] e2e/match-menu.spec.ts:40 - Test quality
`await page.keyboard.press('4');`

**Problem:** Some paths have no test:
- No test reads the Undo button on the main scoring screen. This is why the finding above is not caught.
- Only the key `4` is pressed with the menu open. The `u` key is not tried.
- No test checks that a chosen extra and a note are cleared when a retirement or a penalty ends the innings or the match (`Scorer.tsx:82-83`).
- No unit test has waiting penalty runs equal to the first innings total (the match must not end).

By reading, the code is correct for the last three.

### [NOTE] components/scoring/MatchMenu.tsx:34 - Accessibility
`<button onClick={() => pad.act((n) => penalty(n, 'batting'))}>{T[inn.bat].name}<small>batting now</small></button>`

**Problem:** When More is tapped, the More button is removed and focus is not moved to the menu. After a tap on a team, the menu closes and nothing is read out. A screen reader user cannot tell that 5 runs were added. The line "will start with 5 penalty runs" (`Board.tsx:23`) is also not read out. Also, "Retire batter" (`MatchMenu.tsx:29`) is disabled with no text that says why. The Wicket form has such a text. The focus part is the same as in the older Wicket form. Confirmed from the code.
**Suggestion:** Focus the "More" heading on open, and add a `role="status"` line that says what was just done.

### [NOTE] components/scoring/MatchMenu.tsx:34 - 375 px width
`<div className="opts" role="group" aria-label="Who gets 5 penalty runs">`

**Problem:** `.opts button` has no `overflow-wrap` (`globals.css:61-62`), and `.chase` has none either. A team name of 40 letters with no space (the longest allowed) can push the button or the Board line past a 375 px screen. The e2e width check uses the short names "Team 1" and "Team 2". This is from reading the CSS only.
**Suggestion:** Add `overflow-wrap:anywhere` to `.opts button` and `.chase`.

### [NOTE] components/scoring/Pad.tsx:113 - Penalty runs only between balls
`<button onClick={() => pad.show({ menu: true })}>More</button>`

**Problem:** More is only on the "Score this ball" screen. Example 1: a batter is hurt at the end of an over. The scorer must choose the next bowler before the batter can retire. Example 2: 5 penalty runs are given on the last ball of the match. The match is already over, so the scorer must Undo the ball, add the penalty, and score the ball again. If the chase side is then past the target, the match ends before that ball can be scored again.
**Suggestion:** Ask the user if this is acceptable. If not, show More on the bowler screen and allow a penalty on the result screen.

### [NOTE] lib/domain/engine.ts:228 - Net run rate when no ball is bowled in the chase
`addPenalty(next, inn.owe);`

**Problem:** Example: a 1 over match. The first innings is 0 runs. The bowling side got 5 penalty runs in it, so the match ends before the second innings has a ball. The second innings has 5 runs and 0 balls. If this is the only match of each team, the points table shows a dash for both net run rates (`standings.ts`, `n.faced && n.bowled`). With more matches, the 5 runs count with no balls. Confirmed from the code. This is a very rare case.
**Suggestion:** No change needed unless the user wants a different rule.

## Verdict Rationale

`replay` and `calc` were compared for balls, retirements, returns, penalties to both sides and waiting penalty runs. Both add the same runs and wickets, and only balls add legal balls. Each mark is stored with the number of balls before it, so the fall of wickets has the right score. Undo replays from the start, and retirements, penalties and End innings are each removed with the choices made after them. An innings ended with End innings counts full overs for the net run rate. Retired out counts as out with no bowler wicket, and retired hurt is not out. The keyboard is off while the menu is open. There is no new dependency, no scope creep and no dead code. There is no BLOCK finding. The first WARN should be fixed before the PR, because AC-145 is not fully met.
