# Code Review Report: 022-fielders

**Reviewed:** 2026-12-30
**Model:** Claude Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

5 findings: 0 BLOCK, 2 WARN, 3 NOTE.

This review read the code only. No build, test or browser run was done.

## Findings

### [WARN] components/scoring/WicketPanel.tsx:14 — Test quality
**Quoted:** `const keeper = t === 'stumped' ? fielders.find((p) => p.id === side.keeper)?.id : undefined;`
**Problem:** The code is correct. But no test covers the spec edge case "the stored keeper is the bowler of this ball, or no keeper is stored".
**Failure that would pass:** Change the line to `t === 'stumped' ? side.keeper ?? undefined : undefined`. The e2e tests still pass, because the keeper never bowls in them. When the keeper bowls, no fielder button is pressed, but "Confirm wicket" is enabled, and the tap gives an error.
**Fix:** Add an e2e case: the keeper bowls, choose "Stumped", expect nothing pressed and "Confirm wicket" disabled.

### [WARN] lib/db/matchStore.test.ts:120 — Test quality (AC-91)
**Quoted:** `it('refuses a wicket that cannot happen, also when the action did not check it (AC-91)', ...`
**Problem:** AC-91 also says that balls stored before this change still open, proven by unit tests. No new test stores a ball that the new rules refuse and then opens the match. I found no old test that does this.
**Failure that would pass:** Someone calls `refuseWicket` inside replay (`toBall` in `lib/domain/engine.ts`). An old match where the keeper bowled and made a stumping (stored before this change with the bowler as fielder) no longer opens.
**Fix:** Add a unit test: replay a stored stumping with `fielder === bowler`, then save one more ball with `saveAction`. Both must work.

### [NOTE] e2e/wicket.spec.ts:54 — Test quality (AC-136)
**Problem:** AC-136 asks for unit and e2e proof that the bowler is not offered for caught and stumped. The e2e checks the button list only for caught (line 28).
**Failure that would pass:** The bowler is filtered out only when `t === 'caught'`. The stumped list then shows the bowler.
**Suggestion:** Check the button texts of "Who made the stumping" too.

### [NOTE] components/scoring/WicketPanel.tsx:23 — Panel state
**Quoted:** `<button key={v} aria-pressed={t === v} onClick={() => set({ t: v, f: undefined })}>`
**Problem:** A tap on the way out that is already selected also clears the fielder. For caught, "Confirm wicket" becomes disabled again. For stumped, a chosen "Not recorded" changes back to the keeper. If the scorer then confirms, the keeper is stored.
**Suggestion:** `onClick={() => v !== t && set({ t: v, f: undefined })}`

### [NOTE] .specclaw/changes/008-wicket-and-ball-details/tasks.md:17 — Scope
**Quoted:** `- [ ] `T39` — Wicket panel with fielders, caught and bowled, run out on any delivery (AC-12, AC-13, AC-74, AC-91)`
**Problem:** A note says T39 moved to 022, but the task is still open in the list and T40 depends on it (line 30). A later build of 008 can run T39 again.
**Suggestion:** Remove the task or mark it as done in 022.

## Checked with no finding

- **Wicket rules:** `wicketsOn` and `refuseWicket` agree with SR-24. The replay covers a fielder outside the bowling side and a player out who is not at the crease.
- **Old flows:** `saveAction` checks only new ball rows. Undo, version 1 matches, the sample match and `syncLegacyMatch` (it uses `appendEvent`) do not call the new check. The old pad could not make any wicket that is now refused, except one: a stumping when the stored keeper is the bowler. The scorer can now choose another player or "Not recorded".
- **Panel state:** type, who is out, runs and extras give a correct ball. A change of type clears the fielder. A stored ball or Undo clears the draft.
- **Accessibility:** each button set has a group name and `aria-pressed`. The reason for the disabled button is visible text and is linked with `aria-describedby`. A disabled button does not get keyboard focus, so a screen reader user finds the reason only by reading the text before the button. This is a small limit, not counted as a finding.
- **Design and scope:** the code follows `design.md`. No new dependency and no new page. The other `.specclaw` edits record the split of 004.
- **Dead code:** none found.

## Verdict Rationale

The wicket rules and the panel are correct as far as reading the code can show, and I found no case where a normal ball is now refused by mistake. The two warnings are missing tests for cases that the spec names. They do not block the change.
