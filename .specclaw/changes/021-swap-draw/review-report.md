# Code Review Report: 021-swap-draw

**Reviewed:** 2026-12-29
**Model:** Claude Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

5 findings: 0 BLOCK, 1 WARN, 4 NOTE.

`npx vitest run lib/db/knockout --maxWorkers=1`: 14 passed. Build, typecheck and Playwright were not run by this review.

## Findings

### [WARN] components/tournaments/FixtureList.tsx:87 — Correctness (focus)
`{matches.length > 0 && matches.every((m) => m.status === 'scheduled') && (asking === 'swap' ? (`

**Problem:** This condition hides the form, but `asking` stays `'swap'`. The walk-over buttons in the bracket work while the form is open. Steps: open the swap form, give a walk-over, then press "Undo walk-over". The form opens again without a request, with empty selects. Its `autoFocus` (`SwapTeams.tsx:18`) can take the focus away from the match title, which `Bracket` focuses on purpose. This comes from reading the code; it was not run in a browser. The "remove" confirm already behaved like this, and the change now does the same for the swap form. The same happens when another tab removes the draw and makes it again.
**Fix:** After a successful action, also clear the choice: in `run`, call `setAsking(null)` after `await work()`.

### [NOTE] components/tournaments/FixtureList.tsx:88 — Correctness (two tabs)
`<SwapTeams tournamentId={tournamentId} teams={teams} busy={busy} run={run} onCancel={close} />`

**Problem:** `knockout && teams.length > 2` guards only the button (line 97), not the open form. Another tab can remove the draw, change the format to league and make fixtures. The open swap form then stays on a league page. Submit writes nothing, because `bracket()` throws, but the user sees only "could not be saved".
**Suggestion:** Use `asking === 'swap' && knockout ? ...`.

### [NOTE] lib/db/knockout.ts:70 — Error message
`if (!matches.length || one === two || !draw.includes(one) || !draw.includes(two)) throw new TournamentRuleError('Choose two different teams of the draw.');`

**Problem:** When another tab removed the fixtures, the user did choose two different teams. The message does not say what is wrong. SR-33 is still met: the swap is refused and nothing is stored.
**Suggestion:** Give `!matches.length` its own message, for example "There is no draw now.".

### [NOTE] components/tournaments/SwapTeams.tsx:14 — Accessibility
`<p className="full">The two teams change places. Dates and grounds stay with the matches. If you have set players or toss for their matches, you must set them again.</p>`

**Problem:** Focus goes to the first select, which is after this text. A screen reader user may not hear the warning that players and toss are cleared.
**Suggestion:** Give the paragraph an `id` and set `aria-describedby` on the first select.

### [NOTE] e2e/knockout.spec.ts:118 — Test quality
`await expect(page.getByRole('button', { name: 'Swap two teams' })).toHaveCount(0);`

**Problem:** AC-124 says "no match has started or has a result". The e2e tests check the hidden button after a walk-over (a result) only, not for a live match. One condition covers both, and the unit test covers the refusal for a started match, so the risk is low.

## Acceptance criteria

| AC | Result |
|----|--------|
| AC-122 | Met. Unit test (bye and two matches) and e2e (bye and a match; the other team keeps its place). |
| AC-123 | Met. Unit test sets date, ground, players and toss on two matches and checks both. |
| AC-124 | Met. All refusals compare the stored rows before and after. Button rules are in e2e (see the last NOTE). |
| AC-40 | Test present: the swap is inside the offline section of `e2e/offline.spec.ts`. Not run here. |
| AC-41, AC-42 | Not checked by this review. |
| AC-58 | Met by reading. Names are React text. The e2e test checks the open form with a 40-letter name for sideways overflow. The form has one column below 700 px. |
| AC-62 | No new dependency. |
| SR-33 | Met. One `rw` transaction reads and writes. The rollback test fails a match update after the seeds changed, so it proves all or nothing. |

## Other checks

- **Races:** two tabs cannot mix writes, because each swap checks and writes in one IndexedDB transaction. A swap from an old page is applied to the current draw, so the same swap sent from two tabs puts the teams back. This is acceptable for a relative action.
- **Match setup open in another tab:** `saveSetup` refuses it when the teams of that match changed (`lib/db/matchStore.ts`, knockout team check).
- **Old teams in a waiting match:** the check uses bracket places, in both team orders. The second unit test would fail if the check used the teams of the match.
- **Error behaviour:** a refusal closes the form, shows the message in the alert and focuses the title. This is the same as the other actions.
- **Design adherence:** matches `design.md`. **Scope:** all code files are in `tasks.md`; no extra feature. **Simplicity and dead code:** nothing to remove.

## Verdict Rationale

The store function refuses all cases in SR-33, writes all or nothing, and keeps dates and grounds. The tests check stored data and visible behaviour, not the implementation. No correctness or security defect blocks the PR. The one WARN is a small focus and form-state problem with a one-line fix.

## After the review

- WARN (a hidden form comes back): fixed in 9033d0a for actions in the same tab. For actions in another tab it is accepted, see `design.md`.
- NOTE (wrong message after the fixtures were removed) and NOTE (`aria-describedby`): fixed in 9033d0a.
- The other notes are accepted: nothing wrong can be stored.
