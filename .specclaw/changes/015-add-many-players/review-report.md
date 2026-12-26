# Code Review Report: 015-add-many-players

**Reviewed:** 2026-12-26
**Model:** claude-sonnet-5-6
**Verdict:** APPROVED_WITH_NOTES

## Summary

4 findings: 0 BLOCK, 1 WARN, 3 NOTE.

Reviewed `git diff main...HEAD` (without `.specclaw`). No tests, build or browser were run for this review, so AC-40 and AC-41 are not confirmed here. Scope (D9): all changed source files are listed under T51. No scope creep, no new dependency, no dead code found. The code follows design.md.

## Findings

### [WARN] components/players/NamesBox.tsx:20 — Correctness
**Quoted:** `if (saving.current) return; // a second fast tap`
**Problem:** The guard works only while the save is still running. The local save is fast, so the second tap of a real double tap can arrive after it has finished. The text is then empty, `addPlayers(teamId, [])` throws, the box shows "Type at least one name." and `setDone('')` removes "11 players added.". No player is added twice. On the team page the new squad rows are above the form (`components/teams/Squad.tsx:84`), so the second tap may also land on another control, for example a "Remove" button. This depends on the browser's scroll anchoring. The e2e `dblclick()` (`e2e/names-box.spec.ts:19`) sends both clicks with no gap, so it does not cover this case. Found by reading the code, not reproduced in a browser.
**Fix:** Use the same guard as `components/match-setup/Wizard.tsx` on the submit button: `onClick={(e) => { if (e.detail > 1) e.preventDefault(); }}`.

### [NOTE] lib/domain/playerNames.ts:18 — Correctness
**Quoted:** `.map((line) => line.trim().replace(/^(?:\d+[.)\s]|[-*•])\s*/, '').replace(/\s+/g, ' ').trim())`
**Problem:** AC-97's examples work. Other common pasted forms stay in the saved name. Checked with the same expression in Node: `– Ruwan` (en dash) stays `– Ruwan`, `1 - Kamal` becomes `- Kamal`, `- 2. Nimal` becomes `2. Nimal`, `(3) Saman` stays as it is. A line with only `12` is accepted as a player name.
**Suggestion:** Add `–`, `—`, `◦`, `●` to the bullet class, and repeat the prefix group: `/^(?:(?:\(?\d+[.)\s]|[-–—*•◦●])\s*)+/`.

### [NOTE] lib/db/repo.test.ts:242 — Test quality
**Quoted:** `])('refuses %s and writes nothing', async (_, names) => {`
**Problem:** SR-28's cases are proven: more than 50, a schema-breaking name, a repeat, and a name already in the squad, with a check of players and the outbox. But all of them are refused by `checkNames` before the first write. No test makes a write fail in the middle of the loop, so "all or nothing" is not tested as a rollback. The concurrency test (line 253) would fail if the outer transaction were removed, so the risk is small.
**Suggestion:** One test that makes the second `outbox.add` or `squadMembers` write fail, then expects no new players, links or outbox rows.

### [NOTE] e2e/names-box.spec.ts:63 — Test quality
**Quoted:** `await expect(page.getByLabel('Overs per innings')).toHaveValue('7');`
**Problem:** AC-100 says "Teams, details and players chosen before stay". The test checks overs and one player of the same team. It does not check the two team selects, a chosen captain or keeper, or a player chosen for the other team. Smaller point for AC-98: the long-name case (`lib/domain/playerNames.test.ts:26`) checks only "2 to 60 characters", not that the message has the name.
**Suggestion:** Choose a captain and one Beta player before opening the box, and check them and the team selects afterwards.

## Acceptance criteria and SR-28

| ID | Proof | Result |
|----|-------|--------|
| AC-97 | `lib/domain/playerNames.test.ts` | Proven |
| AC-98 | `playerNames.test.ts`, `repo.test.ts` | Proven (see NOTE on the long name) |
| AC-99 | `e2e/names-box.spec.ts` first test, with reload | Proven (see WARN for a slower double tap) |
| AC-100 | `e2e/names-box.spec.ts` third test | Mostly proven (see NOTE) |
| AC-101 | `e2e/names-box.spec.ts` second test | Proven |
| SR-28 | `lib/db/repo.test.ts` | Proven; mid-write rollback not tested |

## Verdict Rationale

There is no BLOCK finding. The parsing is small and matches FR-31. `addPlayers` reads, checks and writes in one transaction, so a refused list writes nothing and two calls at the same time add the names once. The WARN is a wrong message after a slow double tap; it does not damage data and has a one-line fix.
