# Code Review Report: 008-wicket-and-ball-details

**Reviewed:** 2026-12-30
**Model:** Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

5 findings: 0 BLOCK, 2 WARN, 3 NOTE. Reviewed by reading `git diff main...HEAD` (commit 0de1e2d). No build or test was run.

No fault was found in the score, the figures, the free hit, the save check or old matches.

## Findings

### [WARN] components/scoring/Side.tsx:10 - Correctness (AC-75)
`const feed = c.log.slice(-12).reverse();` with `calc(m, k)` for the last innings only.

**Problem:** Ball by ball shows only the current innings, and only its last 12 balls. No other screen shows a note. Example: the scorer writes a note on the wicket that ends the first innings. The second innings opens at once. The note is saved, but the user cannot read it, unless Undo is used. The list is older code, but the note is new.
**Fix:** Ask the user if this is acceptable. If not, show the notes on the Overs tab, or keep the first innings in the list.

### [WARN] e2e/ball-details.spec.ts:44 - Test quality
`await expect(allRun(page)).toBeDisabled();` is checked for Bye only.

**Problem:** Some edge cases in the spec have no test:
- Undo clears the switch and the note.
- Change bowler keeps the switch and the note. Swap strike is tested for the note only.
- The switch is not available for a wide and a leg bye.
- A new innings does not start with a free hit (first innings ends on a no ball).

The code is correct for all four (`Scorer.tsx:82-83` and `112`, `Pad.tsx:75`, `engine.ts:67`).

### [NOTE] components/scoring/Side.tsx:61 - Correctness (AC-16)
`<span className={l.e.w ? 'wk' : l.e.r >= 4 && !l.e.x ? 'hot' : ''}>`

**Problem:** An all-run 4 says "4 runs", but it is still bold, the same as "FOUR".
**Suggestion:** Use `l.e.boundary` in place of `l.e.r >= 4`.

### [NOTE] components/scoring/Pad.tsx:79 - Accessibility
`{inn.free && <p className="hint"><b>Free hit.</b> The batter can only be run out.</p>}`

**Problem:** A screen reader does not read this line when it appears after a no ball.
**Suggestion:** Keep an element with `role="status"` on the pad, and put the text inside it.

### [NOTE] components/scoring/Scorer.tsx:56 - Note can be lost
`...cur.current, ...(now && { m: now.m, events: now.events }), ...NO_DRAFT,`

**Problem:** When a save fails, or another tab scores, the typed note and the switch are cleared. After a failed save the scorer must type the note again. This is the same reset as for the extra buttons.

## Verdict Rationale

The free hit is worked out in the replay. A no ball sets it, a legal ball clears it, a wide keeps it, and a new innings starts without it. `saveAction` takes it from its own replay, and a refused ball writes nothing, because the throw is inside the same transaction. Replay does not refuse anything, so old matches open with the same score. The boundary value of old and imported balls already matches the new text in Ball by ball. There is no new dependency and no scope creep that matters (the smaller "Wicket" button text is reported in T40). There is no BLOCK finding.
