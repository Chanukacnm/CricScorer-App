# Code Review Report: 010-overs-reduction-and-no-result

**Reviewed:** 2026-12-31
**Model:** Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

8 findings: 0 BLOCK, 3 WARN, 5 NOTE. Reviewed by reading `git diff main...HEAD` (commit f77a08f). No build or test was run. Nothing was checked in a browser.

No fault was found in the result after a revised target (penalty runs, retired out, all out, undo), in the count of overs started with wides and no balls, in the saved figures and their version, or in the knockout locks. One part of AC-79 is not met: a bowler who is already chosen can bowl past the new quota.

## Findings

### [WARN] lib/domain/engine.ts:197 - Correctness (AC-79)
`inn.overs = overs;`

**Problem:** A reduction does not remove a chosen bowler who has now used the new quota. `playBall` (`actions.ts:39`) does not check the quota. Example: a 10 over match, quota 2. X bowls over 1 and Y bowls over 2. The scorer chooses X for over 3. Before the first ball, rain reduces the match to 5 overs, quota 1. The screen still says "Score this ball" with X, and X bowls a second over. "Change bowler" shows X as "quota done", but nothing makes the scorer open it. Confirmed from the code.
**Fix:** In the `reduce` case, when the current over has no ball yet and the chosen bowler has used the new quota, set `inn.bw = null`. The scorer then chooses again. An over that has started can be finished. Add a unit test.

### [WARN] lib/domain/standings.ts:24 - Correctness (net run rate, AC-148)
`...(k === 0 && s.revised !== null ? { runs: s.revised - 1, balls: s.inn[1].overs * 6 } : { runs: inn.tot, balls: oversBalls(s, k) }),`

**Problem:** "Keep target" and "New target" with the same number give different net run rates. Example: A makes 72 in 6 overs. The chase is reduced to 3 overs. B makes 40, so A wins by 32 runs.
- "Keep target": the net run rate of A is 72/6 - 40/3 = -1.33. The winner gets a minus figure.
- "New target" with 73 typed: it is 72/3 - 40/3 = +10.67.

The result and the target are the same in both cases. `design.md` says the revised rule is there so that a winner cannot lose net run rate. With "Keep target" this can still happen. Confirmed from the code.
**Fix:** Ask the user which rule is wanted when the chase overs are reduced and the target is kept. One option is to treat "Keep target" in the 2nd innings as a revised target with the same number. Then the scorecard text and the penalty rule follow too.

### [WARN] lib/db/leaders.test.ts - Test quality (AC-146, AC-147, SR-25)
**Problem:** Some paths have no test. The code is correct for them by reading, except where another finding says so.
- AC-146: no test loads the tournament leaders with a stopped match. Only the career is tested.
- AC-146: the points table test stops a match before any ball, so the net run rate is empty anyway. Only the pure test in `standings.test.ts` checks that a no result is left out.
- No test for a stopped group match after the knockout is made (Undo must be refused).
- AC-79: no test for a reduction after the next bowler is chosen.
- SR-25: `reduceBlocked` is tested in the actions and in the replay, but no test calls `saveAction` with a bad `reduce` event. `actions.test.ts` and `matchStore.test.ts` are listed in T43 and did not change.
- AC-78: the e2e test never presses "Keep target".

### [NOTE] components/scoring/Board.tsx:22 - Correctness of screen text
`: <span className="pill">Projected<b>{c.legal ? Math.round((c.tot / c.legal) * maxBalls) : 0}</b></span>}`

**Problem:** A match can now have a result in the 1st innings. The board then shows "No result: Rain" and also "Projected 72". Line 24 also still shows "Team 2 will start with 5 penalty runs", but that side will not bat. Confirmed from the code.
**Suggestion:** Show these two only when `!m.result`.

### [NOTE] components/scoring/Pad.tsx:27 - 375 px width
`<p className="result">{resultText(m.result)}</p>`

**Problem:** The reason is typed text of up to 140 letters. `.result` (36px) has no `overflow-wrap`, and `body` has `overflow-x:clip`. A reason with a long part and no space, such as "Rain,thunderandlightningstoppedplay", is cut off on a 375 px screen. The same is true in `Scorecard.tsx:9`. The e2e width check may not see it, because the page does not scroll. This is from reading the CSS only.
**Suggestion:** Add `overflow-wrap:anywhere` to `.result`.

### [NOTE] components/scoring/Scorer.tsx:160 - Error message is far from the button
`{s.err && <p className="errbar" role="alert">{s.err}</p>}`

**Problem:** The menu is now long. A refused value, such as new overs "9" in a 4 over match, shows its message at the top of the page. On a phone the scorer is at the "Reduce overs" button and may not see it. It looks as if nothing happened. A screen reader does read it. This is from reading the code only.
**Suggestion:** Show the message near the button, or move it into view.

### [NOTE] components/scoring/OversMenu.tsx:30 and :47 - Accessibility
`<button disabled={!overs || (second && !aim) || (aim === 'new' && !runs)}`

**Problem:** "Reduce overs" and "End match" are disabled with no text that says why. "Retire batter" and the Wicket form use `aria-describedby` for this. Enter in the overs, target or reason field does nothing, because there is no form.
**Suggestion:** Add one short line for each button and link it with `aria-describedby`.

### [NOTE] lib/db/leaders.ts:29 - Two tables disagree
`if (all.length > 0) done.push(players); // a walk-over has none`

**Problem:** A match that stopped before its first ball has no figures. If it is the only finished match, the points table shows it, but the Leaders box says "The leaders start after the first finished match." Confirmed from the code.
**Suggestion:** Change the text to "after the first match with a ball".

## Verdict Rationale

`replay`, `target`, `winOrTie` and `endIfDone` were followed for reductions, revised targets, penalty runs to both sides, retirements, all out and undo. Each innings reads its own overs, and undo replays from the start. A stopped match gets the status `abandoned`, takes the same locks as `completed`, and accepts no more events. The other places that read the status, the result or the overs were checked: the home page, the match page, the match card, the fixture list, the qualifiers, the points table, the leaders and the career. The old engine in `legacy.ts` is not used by any screen. The keyboard is off while the menu is open. There is no new dependency, no scope creep and no dead code. There is no BLOCK finding. The first WARN should be fixed before the PR, because AC-79 is not fully met. The second WARN needs a choice from the user.
