# Security Report: 003-tournaments

**Reviewed:** 2026-12-26
**Model:** claude-sonnet-5-6
**Verdict:** APPROVED_WITH_NOTES

No preset or review-pack Security rules were provided. The review used the threat model, SR-29, SR-16, SR-17 and the specclaw checks.

## Threat Model

- **Assets:** tournament records, their team lists, and the outbox entries written with them. Teams made inside the tournament form are stored too.
- **Entry points:** the tournament form; the team form opened inside it; the `id` in the address of `/tournament`; the new saved page `/tournament` in the service worker.
- **Trust boundaries:** form input and address into IndexedDB. The outbox is a later boundary to a server: nothing in this change sends it.

## Summary

3 findings: 0 BLOCK, 1 WARN, 2 NOTE

## Findings

### [WARN] lib/db/tournaments.test.ts:49 — SR-29
**Code:** `await expect(saveTournament(id, cup, [a, b, c])).rejects.toThrow(TournamentRuleError);`
**Attack:** No attack works today, because the check at `lib/db/tournaments.ts:32` runs before every write. SR-29 asks for a unit test that nothing is written in each case. The "archived team newly added" case only checks the error, so a later change that writes before this check could leave a partial save and the test would still pass.
**Fix:** Take `stored()` before the call and compare it after. Also cover a new tournament (`id` null) with an archived team.

### [NOTE] lib/db/tournaments.ts:37 — SR-29 (input)
**Code:** `: await update('tournaments', id, details);`
**Attack:** `TournamentDetails` limits the fields only at compile time. A future caller that passes a wider object (for example imported data) could change `format`, `shareId` or `shareEnabled` on an edit, if the values fit the schema. The only caller today (`components/tournaments/TournamentForm.tsx:52-55`) builds a fixed object, so there is no path now.
**Fix:** Copy the eight allowed fields by name before `create` and `update`.

### [NOTE] lib/db/repo.ts:134 — SR-29 (threat model)
**Code:** `await db.outbox.add({ table, id: row.id, op, payload: row, attempts: 0, createdAt: now() });`
**Attack:** Tournament and team-link rows now enter the outbox. The team count, duplicate, date order and archived-team rules are only in `saveTournament` on the device. When sync is built, a changed client could send rows that break them.
**Fix:** Add the outbox boundary to the threat model, and require the server side of the sync change to repeat these rules and check the owner.

## Requirements

- **SR-29: met in code, test proof partly missing.** `lib/db/tournaments.ts:24-33` refuses an unknown or archived tournament, an end before the start, a team twice, fewer than 2 or more than 32 teams, and an unknown or archived newly added team, all before the first write. Schema rules are applied by `validate` (`lib/db/repo.ts:141` and `:168`) before the row is put. All writes are in one transaction (`lib/db/tournaments.ts:23`), so an error stops them together. Tests at `lib/db/tournaments.test.ts:64-92` compare the stored data for the cases there. The archived-team case does not (see WARN).
- **SR-16: met.** Tournament and team names are shown as React text (`app/tournament/page.tsx:35,43`, `components/tournaments/TournamentList.tsx:22`, `components/tournaments/TournamentForm.tsx:89`). The diff has no `dangerouslySetInnerHTML`. `e2e/tournament.spec.ts:30-46` checks an HTML-like tournament name.
- **SR-17: met.** Every write goes through `create`, `update` or `archive`, which use `tournamentSchema` and `tournamentTeamSchema` (`lib/db/repo.ts:52-53`, `lib/domain/schemas.ts:91-114`).

## Checks with no finding

- **Input limits:** name 2 to 60 after trim, overs 1 to 50, points 0 to 10, real ISO dates, 2 to 32 teams. `whole()` turns an empty or non-digit value into `NaN`, which the schema refuses.
- **`id` from the address:** used only as an IndexedDB key (`lib/db/tournaments.ts:48`). An unknown, empty or archived id shows "not found". It is not put into HTML. Links use the stored id with `encodeURIComponent`.
- **Service worker:** `public/sw.js:8` adds `/tournament` to the pages saved at install. Offline pages are matched by path only, and page visits are not added to the cache. The saved page holds no user data. The route is also in the security-header test.
- **Secrets and supply chain:** no key-shaped string in the diff or in `proposal.md`, `spec.md`, `tasks.md` and `security-requirements.md`. Other files in the change folder were not read. The diff has no dependency change and no new shell-out.

## Verdict Rationale

No finding lets anyone read or change data they should not, run code or take over an account. The data is local to the device and the write path refuses bad input before it writes. The one WARN is a missing test proof for part of SR-29. The two NOTEs are hardening for later changes.
