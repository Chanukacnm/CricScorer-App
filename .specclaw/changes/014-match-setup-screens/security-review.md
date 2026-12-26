# Security Report: 014-match-setup-screens

**Reviewed:** 2026-12-26
**Model:** Sonnet 5.6
**Verdict:** APPROVED

No Security rules block (preset or review pack) was given. The review uses the threat model, `security-requirements.md`, the spec criteria and the specclaw checks. This was a code read only. No test, build or scan was run.

## Threat Model

- **Assets:** match records (teams, playing XI, captain, keeper, toss), team and player records on the device.
- **Entry points:** the three setup steps, inline new team and new player, `/match?new=1`, `/match?id=` for a saved `scheduled` match.
- **Trust boundaries:** form input into IndexedDB. Stored names back to the screen. No network call, server route, account or secret is added by the files read.

## Summary

0 findings: 0 BLOCK, 0 WARN, 0 NOTE

## Findings

No findings.

## Requirements

- **SR-23: met.** The wizard writes a match only through `saveSetup` (`components/match-setup/Wizard.tsx:48`). Its other writes are a squad link (`Wizard.tsx:71`) and team or player records (`TeamForm.tsx:51`, `PlayerForm.tsx:87`). `saveSetup` uses `create` or `update` (`lib/db/matchStore.ts:88-93`), and both run `assertMatchRules` (`lib/db/repo.ts:152`, `:179`, rules at `:113-120`). A match that is not `scheduled`, or is removed, is not overwritten (`matchStore.ts:92`). The test at `lib/db/matchStore.test.ts:148-163` covers every rule in SR-23 for a new save, a changed save and `update`.
- **SR-16: met.** All names are React text or attribute values: options (`TeamStep.tsx:21`, `XiStep.tsx:31`), buttons (`XiStep.tsx:21`, `TossStep.tsx:10`), headings and labels (`XiStep.tsx:14-15`, `Wizard.tsx:86`), error messages (`Wizard.tsx:91`), home cards (`app/page.tsx:29`), toss line (`components/scoring/Scorecard.tsx:10`). The files read contain no `dangerouslySetInnerHTML`. The test at `e2e/match-setup.spec.ts:62-72` uses a team name with HTML. The full grep of AC-58 was not run by this review.
- **SR-17: met.** Inline new team and new player render the same `TeamForm` and `PlayerForm` components (`Wizard.tsx:81`). Both save through `saveWithImage`, then `create`, then the shared zod schema (`repo.ts:212`, `:140`). The unique team name check also applies (`repo.ts:151`).
- **SR-20: met, with a limit.** `design.md` lists no new dependency, `package-lock.json` is present, and `.env*` is ignored (`.gitignore:10`). No key-shaped string is in the change documents read (proposal, spec, design, tasks, security requirements). A dependency diff and the secret scan were not run.

## Error messages and console output

- `Wizard.tsx:51-52` logs and shows the error of a failed save. The messages that can come from this path are fixed rule texts, schema field messages, and table names with record ids. No secret, account data or typed value from another record was found.
- `Wizard.tsx:74-75`, `TeamForm.tsx:64-65` and `PlayerForm.tsx:97-98` show a fixed message and log the error object on the device only.
- `app/match/page.tsx:37-38` logs the match id and shows the error message. `matchStore.ts:47` and `:52` put only team or player ids in it.

## Observations outside security (not counted, for the code review)

- `components/match-setup/draft.ts:43` checks for an archived team only on the `teams` step. A saved match opens at the `xi` step (`Wizard.tsx:31`), so it can be started with a team that was archived after it was saved. This touches AC-72, not data safety.
- `Wizard.tsx:96` saves for later from the `xi` step without the XI checks. With more than 15 players the schema refuses the save (no bad data is stored), but the user sees the technical "Invalid matches row" text.

## Verdict Rationale

The change adds screens over a save path that already enforces the match rules inside the database transaction. Names are shown as text, inline forms use the same validation as their pages, and error messages show no private data. No finding meets the bar of a quoted line, an attack and a broken rule.
