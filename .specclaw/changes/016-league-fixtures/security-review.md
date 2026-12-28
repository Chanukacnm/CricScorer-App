# Security Review: 016-league-fixtures

**Reviewed:** 2026-12-28
**Model:** Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

Read-only code review. No tests, scripts or builds were run. "Proving test" names the test that covers the rule, not a test result.

## Threat Model

- **Assets:** tournament matches and their scores.
- **Entry points:** the fixture buttons, the match setup of a fixture, the `id` in the address of `/tournament` and `/match`.
- **Trust boundaries:** form input and address into IndexedDB. There is no server code, so these rules run only on the device.

## Summary

2 findings: 0 BLOCK, 0 WARN, 2 INFO.

## Requirements

### SR-30: met

Every check is in the write path and inside the same transaction as the write.

| Refused | Code | Proving test |
|---|---|---|
| Setup with other overs or ball type | `lib/db/matchStore.ts:97-98` | `lib/db/matchStore.test.ts:178-182` |
| Setup with a team that is not in the tournament | `lib/db/matchStore.ts:99-100` | `lib/db/matchStore.test.ts:180-182` |
| Setup for an archived tournament | `lib/db/matchStore.ts:95-96`, `lib/db/tournaments.ts:56` | `lib/db/matchStore.test.ts:188-192`; open path `e2e/fixtures.spec.ts:151-160` (`app/match/page.tsx:34-35`) |
| Make for an unknown or archived tournament | `lib/db/tournaments.ts:70-71` | `lib/db/tournaments.test.ts:148-151` |
| Make when there are fixtures | `lib/db/tournaments.ts:72` | `lib/db/tournaments.test.ts:129-136` (also two calls at once) |
| Remove when a match has started | `lib/db/tournaments.ts:86-87` | `lib/db/tournaments.test.ts:154-168` (live, completed, abandoned) |
| Change of teams, overs or ball type with fixtures | `lib/db/tournaments.ts:36-39` | `lib/db/tournaments.test.ts:171-187` |

- Transactions: `lib/db/matchStore.ts:88`, `lib/db/tournaments.ts:24`, `:69`, `:85`.
- A setup of a match that was already started or removed is also refused (`lib/db/matchStore.ts:93`), so a removed fixture cannot be saved again from an old tab.
- A failed write in the middle of Make leaves no fixtures (`lib/db/tournaments.test.ts:142-147`).

### SR-16: still holds

Names and grounds are rendered as React text: `components/tournaments/FixtureList.tsx:66`, `components/matches/MatchCard.tsx:12-13`, `components/match-setup/TeamStep.tsx:23`, `components/match-setup/Wizard.tsx:111`. No `dangerouslySetInnerHTML` in the files read. Proving test: `e2e/fixtures.spec.ts:26-40` (markup as a team name, no `img` element). `scripts/check-html.mjs:8-18` checks `app`, `components` and `lib`.

### SR-17: still holds

Fixtures are written only with `create`, `update` and `archive`, which validate the full row with the shared schema (`lib/db/repo.ts:141`, `:168`, `:226`). No schema change was needed; `matchSchema` already has `tournamentId`, `stage` and `round` (`lib/domain/schemas.ts:140-142`). Proving test for refusal through this path: `lib/db/tournaments.test.ts:74-84`.

### SR-23: still holds

`assertMatchRules` runs on create and on every setup change (`lib/db/repo.ts:114-122`, `:153`, `:180`). Proving test: `lib/db/matchStore.test.ts:149-165`.

### SR-29: still holds

The earlier tournament checks are unchanged in effect (`lib/db/tournaments.ts:26-35`). Proving tests: `lib/db/tournaments.test.ts:42-53` and `:67-107`.

## Findings

### [INFO] lib/db/repo.ts:180 — SR-30 (Input)

**Code:** `if (table === 'matches' && SETUP_FIELDS.some((f) => f in patch)) assertMatchRules(row as Match);`
**Attack:** the tournament rules are only in `saveSetup`. A later caller that writes a fixture with `update('matches', ...)` can set other overs, another ball type or an outside team, and nothing refuses it. No screen in this change does that.
**Fix:** for 005, check the tournament rules again on the sync server (already noted in the security requirements). Keep `saveSetup` as the only setup write on the device.

### [INFO] lib/db/matchStore.test.ts:180 — SR-30 (Input), test coverage

**Code:** `[{ ...alone, teamB: outside }, 'in the tournament'], [{ ...alone, teamB: crypto.randomUUID() }, 'in the tournament'],`
**Attack:** a later edit that checks only `teamB`, or checks the archived tournament only on Start, would let a wrong setup be saved while the tests still pass. The code today covers both (`lib/db/matchStore.ts:95-100`).
**Fix:** add one case with an outside `teamA`, and one `'scheduled'` save for an archived tournament.

## Other checks

- `package.json` lists six runtime dependencies and nothing for fixtures; `lib/domain/fixtures.ts` imports nothing. The history of `package.json` was not compared.
- No secrets or personal data in the files read. The other files under `.specclaw/changes/` were not scanned.

## Verdict Rationale

SR-30 is met: each listed refusal is enforced in the write path, in one transaction with the write, and has a unit test. SR-16, SR-17, SR-23 and SR-29 still hold. The two INFO notes are about later callers and test coverage, and neither gives a way to change data today.
