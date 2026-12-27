# Code Review Report: 003-tournaments

**Reviewed:** 2026-12-26
**Model:** claude-sonnet-5-6
**Verdict:** APPROVED_WITH_NOTES

## Summary

8 findings: 0 BLOCK, 4 WARN, 4 NOTE.

This is a static review. No build, test or browser was run.

## Findings

### [WARN] components/tournaments/TournamentForm.tsx:79 (and :53) — Correctness
`{input('endsOn', 'End date (optional)', { type: 'date' })}` with `endsOn: v.endsOn || null`
**Problem:** A date input gives `''` when the date is incomplete or impossible (for example 31 February), and the form has `noValidate`. The save then stores "no end date" without any message. On an edit, a stored end date can be removed this way. This is a silent default, which `context.md` and NFR-4 do not allow. This comes from the HTML date input rules; it was not tried in a browser.
**Fix:** Read `validity.badInput` of the date inputs on submit and refuse with "The end date is not valid." (the message at line 16 already exists).

### [WARN] components/tournaments/TournamentForm.tsx:37 — Correctness (stale state)
`const teams = active && [...joined.filter((x) => x.deletedAt !== null), ...active];`
**Problem:** A team that is chosen but not yet joined, and is then archived in another tab, has no button any more. Its id stays in `chosen`, so the count still includes it. Save refuses with "Choose the teams again." (`lib/db/tournaments.ts:33`), but the user cannot take that team out. The only way is Cancel, which loses everything typed.
**Fix:** Drop from `chosen` the ids that are not in `teams` (when the teams are loaded), or do this when the save refuses.

### [WARN] e2e/tournament.spec.ts:88-108 — Test quality (AC-103)
`await newTournament(page, 'Club Cup', '2027-01-10', ['Red Lions', 'Blue Bears'], true);`
**Problem:** The edited tournament has the default ball type and points and no end date, and the test changes only name, overs and teams. If the edit form did not load the stored ball type, points or end date (`TournamentForm.tsx:26-30`), a save would overwrite them and every test would still pass.
**Fix:** Start the edit test from non-default values, change only the name, and assert after reload that dates, ball type and points are the same.

### [WARN] lib/db/tournaments.test.ts:43-50 — Test quality (SR-29, AC-106)
`await expect(saveTournament(id, cup, [a, b, c])).rejects.toThrow(TournamentRuleError);`
**Problem:** SR-29 asks for a unit test for each rule that also proves nothing is written. For an archived team that is newly added, there is no `stored()` comparison and no case for a new tournament (`id` null).
**Fix:** Take `stored()` before, try both a new save and an edit, and compare after.

### [NOTE] lib/db/tournaments.test.ts:72-85 — Test quality (one transaction)
**Problem:** Every refused case fails before the first write. The tests would still pass if the `db.transaction` wrapper at `lib/db/tournaments.ts:23` was removed, so "all of it, or nothing" is correct in the code but not proven.
**Suggestion:** One test that makes the link write fail (for example, a spy on `tournamentTeams.put`) and then compares `stored()`.

### [NOTE] components/tournaments/TournamentForm.tsx:96 (and :46-50) — Accessibility
`<p className="err full" role="alert">{err}</p>`
**Problem:** The wrong field is not marked (`aria-invalid`, `aria-describedby`) and does not get focus; `TeamForm` does set `aria-invalid`. `submit` also does not clear `err`, so a second press with the same error changes nothing and may not be read out again.
**Suggestion:** `setErr('')` at the start of `submit`, and set `aria-invalid` on the failed field.

### [NOTE] components/tournaments/TournamentForm.tsx:68 — Accessibility
`if (adding) return <TeamForm ... />`
**Problem:** The button that had focus is removed, so focus goes to the page body, both when the team form opens and when it closes. Keyboard and screen reader users lose their place.
**Suggestion:** Focus the team name field on open and the "New team" button on return.

### [NOTE] e2e/tournament.spec.ts:46, 66-79 — Test quality (AC-1, AC-102)
`await expect(page.getByText(/2027.*2027 · League · 12 overs · Leather ball/)).toBeVisible();`
**Problem:** The regex does not prove which day and month were stored. For AC-102, only an empty name is tried in e2e; 1 and 61 characters are not (the unit test tries only 1).
**Suggestion:** Assert the day and month in a way that does not depend on locale order, and add a 61 character name.

## Checked with no finding

- `saveTournament`: one transaction that covers all tables of the nested writes; rules are checked before any write; an archived team that already joined can stay; a removed team can be added again once; an archived or unknown tournament is refused.
- Number fields: empty, decimal, negative and text values become `NaN` and are refused; none is read as 0.
- Date display (`TournamentList.tsx:8`) is read as local time, so the day does not move.
- Cancel then edit again starts from the stored values, because the form is mounted again.
- AC-1 (tournament part), AC-40, AC-58, AC-104 and AC-105 have tests that would fail if the feature was broken.
- Scope (D9): all changed source files are listed in `tasks.md`. Design (D8): no difference found. No dead code found. No `dangerouslySetInnerHTML` and no new dependency in the diff.

## Verdict Rationale

The write path follows the spec and the security rules, and no finding causes wrong data in normal use. The two form problems (an incomplete end date saved as none, and a chosen team that cannot be removed) are edge cases, but both are small to fix and should be fixed before the PR. The two test gaps leave AC-103 and SR-29 partly unproven.
