# Security Report: 007-match-setup

**Reviewed:** 2026-12-26
**Model:** Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** match records (teams, playing XI, captain, keeper, toss) and the ball events of a match.
- **Entry points:** `saveSetup`, `create` and `update` on matches, the old form and the old `localStorage` import, the scorer buttons (openers, Undo), a stored `scheduled` match that is opened again.
- **Trust boundaries:** form input into IndexedDB, stored rows into the engine. The change adds no network entry point.

## Summary

2 findings: 0 BLOCK, 0 WARN, 2 NOTE

## Findings

### [NOTE] lib/db/matchStore.ts:89 — Input: a match can become `live` with setup values not chosen
**Code:** `return (await update('matches', id, { ...setup, status })).id;`
**Attack:** No outside attacker. A later caller that skips `problem()` calls `saveSetup(..., 'live')` with an empty XI and no toss. The write path accepts it. The match then fails to open (`engine.ts:85`, "cannot tell which team bats first"), and `matchStore.ts:88` refuses to set it up again. A toss winner with no decision is also accepted, and `matchStore.ts:58` reads it as no toss. SR-23 is still met. No code read here calls `saveSetup` yet (the screens are in 014).
**Fix:** In 014 (or here), refuse `live` in `saveSetup` unless both XIs and the toss winner and decision are set.

### [NOTE] lib/db/repo.ts:116 — Input: the old import can now be refused for a shared player
**Code:** `if (new Set(all).size !== all.length) throw new MatchRuleError('A player can be only once in the two playing XIs.');`
**Attack:** No attacker. `insertLegacy` reuses players from the squad of a team with the same name (`legacy.ts:281`). If one stored player is in both squads and the name is typed in both lists, the create is refused. For the one-time import, the old match stays unmoved in `localStorage`. It fails loudly and loses no data. This is the intended rule. It is noted because it changes what the old form accepts.
**Fix:** None needed for security. Add a test if this case must have a clearer message.

## SR-23 / AC-90

Rules: `lib/db/repo.ts:113-121`. Run on every create (`repo.ts:152`) and on every update that names a setup field (`repo.ts:179`). `SETUP_FIELDS` (`repo.ts:122`) lists every field the rules read.

| Case | Rule | Test proof in `lib/db/matchStore.test.ts` |
|---|---|---|
| Same team on both sides | `repo.ts:115` | line 149 |
| Player twice in one XI | `repo.ts:116` | line 150 |
| Player in both XIs | `repo.ts:116` | line 151 |
| Captain outside own XI (A and B) | `repo.ts:118` | lines 152-153 |
| Keeper outside own XI (A and B) | `repo.ts:118` | lines 152-153 |
| Toss winner is neither team | `repo.ts:120` | line 154 |
| Values not chosen are allowed on `scheduled` | `repo.ts:117` | lines 135-136 and 147 |

Each refused case is tried through three calls (new save, save of a stored match, direct `update`, lines 156-160). Line 161 checks that events, matches and outbox did not change. Lines 164-169 show that an old row that breaks a rule can still be finished.

## Other write paths to the matches table

| Path | Rules run | Comment |
|---|---|---|
| `create`, `saveSetup` | yes | |
| `update` with a setup field | yes | |
| `saveLegacyMatch`, `migrateLegacy` | yes | both go through `create` at `legacy.ts:286` |
| `saveAction` | no | `matchStore.ts:124` changes only `status` and `result` |
| `syncLegacyMatch` | no | `legacy.ts:538` changes only `status` and `result` |
| `archive` | no | `repo.ts:225` changes only `deletedAt`, `updatedAt`, `rev` |
| `saveWithImage` | not used for matches | typed to `teams` and `players` |
| `put` (exported) | no | in the files read, it is called only for `matchEvents` outside `repo.ts` |

No path read here lets setup values skip the rules. I had no search tool, so I did not search the whole tree for direct `db.matches` writes.

## Requirements

- **SR-23:** met. See the table above.
- **SR-22 (undo touches only the last action):** met. `saveAction` checks the version (`matchStore.ts:105`) and refuses an undo that does not start at `undoEvents(before)[0]` (`matchStore.ts:109`). Before the first ball, `undoEvents` returns one choice (`actions.ts:70-73`). Tests: `matchStore.test.ts:44-58`, `:95`, `:115`; `actions.test.ts:193-201`. In a match with no toss, the button for the last remaining choice is hidden (`Pad.tsx:15`, `e2e/opening.spec.ts:21`). If it were sent anyway, `readState` throws (`engine.ts:85`) and the transaction writes nothing. I saw no unit test for that last case. In the 2nd innings, Undo after choosing openers also removes the last ball of the 1st innings. The spec says so.
- **SR-16:** met for the changed files. The toss line is rendered through React (`Scorecard.tsx:10`) and copied as plain text (`engine.ts:272`). The changed components read here have no `dangerouslySetInnerHTML`. I did not run `scripts/check-html.mjs`.
- **SR-17:** met for this change. Match rows are checked by `matchSchema` in `create` and `update`. The step checks use the same schema fields (`draft.ts:41-46`). Inline new team and new player screens are not in this change (014), so review that part there.
- **SR-20:** met as far as read. `design.md` lists no new dependency and `.gitignore:10` ignores `.env*`. I saw no key in the 007 files that I read. I did not run `scripts/check-secrets.mjs` or compare `package-lock.json`.

## Verdict Rationale

The save path enforces every rule of SR-23, and each listed case has a test. The other write paths change no setup value or go through the same rules. The new undo before the first ball still removes only the last action, and the version check is unchanged. The two notes are optional. This was a code read of the current files without a diff, and no test or script was run.
