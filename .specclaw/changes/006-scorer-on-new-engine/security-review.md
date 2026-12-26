# Security Report: 006-scorer-on-new-engine

**Reviewed:** 2026-12-26
**Model:** Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

No Security rules block (preset or review pack) was given. The review used the threat model, SR-22, SR-16, SR-20, SR-7/SR-17 and the specclaw checks. This was a code read only. No test, script, grep or git diff was run.

## Threat Model

- **Assets:** stored ball events, match status and result, outbox rows.
- **Entry points:** scoring taps, undo and keyboard shortcuts from one or more tabs; the `id` query value of `/match`; rows already stored in IndexedDB.
- **Trust boundaries:** screen state into IndexedDB; stored rows back to the screen; test data into a public repo.

## Summary

3 findings: 0 BLOCK, 1 WARN, 2 NOTE

## Findings

### [WARN] lib/db/matchSaver.ts:47 — SR-22 (save from a screen that does not match the store)
**Code:** `if (stored) this.version = stored.version;`
**Attack:** No attacker is needed. An undo of a dot ball (not the last ball of an over) fails to save, and the re-read also fails. The version stays valid and the screen keeps the undone state (`components/scoring/Scorer.tsx:53`). The next tap clears the error (`Scorer.tsx:71`). It passes the version, `seq` and replay checks, so it is saved after the ball the user had undone. The screen and the database then differ until a reload. No test covers `stored === null`.
**Fix:** When `stored` is null, refuse all later saves, for example set `this.version = -1`. The next save then raises `StaleMatchError` and reads the match again. Add a test where both `save` and `load` fail.

### [NOTE] lib/db/matchStore.ts:101 — SR-22 (only undo changes stored events)
**Code:** `for (const e of rows) await put(db, 'matchEvents', e, 'upsert');`
**Attack:** A future caller passes a new row that reuses the `id` of a stored event. The old event is overwritten. No current path does this, because `toRows` uses `crypto.randomUUID()` (`matchStore.ts:29`).
**Fix:** Insert new events with `add` so that a repeated `id` aborts the transaction.

### [NOTE] lib/db/matchStore.ts:86 — SR-22 (stale screen)
**Code:** `if (!match) throw new RecordNotFoundError('matches', matchId);`
**Attack:** One tab removes a match (sets `deletedAt` on the match row). A second tab that is still open can still save balls to it, because the version counts only events and `saveAction` does not check `match.deletedAt`. `loadMatch` does check it (line 70). I saw no screen in the reviewed files that removes a match.
**Fix:** `if (!match || match.deletedAt !== null) throw ...`.

## Requirements

- **SR-22 / AC-89: met.**
  - Stale save and stale undo write nothing: check at `lib/db/matchStore.ts:88`, inside the `rw` transaction at line 84. Proof: `lib/db/matchStore.test.ts:87-94` compares events, matches and outbox. `lib/db/matchSaver.test.ts:43-63` covers two tabs.
  - A failed action leaves no row: one transaction. Proof: `matchStore.test.ts:96-104` fails after the rows are written and compares all three tables.
  - Only undo sets `deletedAt`: new rows with `deletedAt` are refused (`matchStore.ts:99`), and undo of an older event is refused (line 92). Proof: `matchStore.test.ts:106-114` and `41-50`.
  - Only the last action: `lib/domain/actions.ts:77-81`. The store test at line 41 undoes a single ball. The case with a ball, a batter and a swap is proven at `lib/domain/actions.test.ts:171-178`, not at database level.
- **SR-16: met for the files read.** No `dangerouslySetInnerHTML` in the changed components or page. Names and error text are rendered as JSX text. The repo-wide grep (`scripts/check-html.mjs`) and the e2e part of AC-58 were not run.
- **SR-20: met.** The changed files import only packages already listed in `package.json` (`dexie`, `dexie-react-hooks`, `next`, `react`, `@playwright/test`, `vitest`). No git diff of `package.json` or the lockfile was made. `.env*` is ignored (`.gitignore:10`).
- **SR-7 / SR-17: met.** New events are validated before any write (`matchStore.ts:97`, then 101). Undone rows are validated before each put (line 94) in the same transaction. Status and result go through `update()`, which validates (`lib/db/repo.ts:149`).
- **Public repo data: clean.** `e2e/__fixtures__/m1-match.json` holds only the sample team and player names (`lib/domain/scoring.ts:177-179`), random ids and timestamps. `ownerId` and `shareId` are null. It has no email, token, key or image data.

## Verdict Rationale

Nothing lets one person read or change data they should not, or run code. The three new exports in `lib/db/repo.ts` stay inside the app, and SR-22 is met with test proof. The WARN needs two storage failures in a row and a user who keeps scoring, but it can leave a wrong score stored without any message, and the fix is one line.
