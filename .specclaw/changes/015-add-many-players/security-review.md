# Security Report: 015-add-many-players

**Reviewed:** 2026-12-26
**Model:** claude-sonnet-5-6
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** player and squad records (player names are personal data), and the outbox entries that carry a copy of each new row.
- **Entry points:** text typed or pasted into the names box, on the team page and in match setup.
- **Trust boundaries:** form input into IndexedDB. The outbox payload will cross to the server when it is synced; no code in this change sends it.

## Summary

4 findings: 0 BLOCK, 0 WARN, 4 NOTE

## Checks

- **Input limits:** `checkNames` refuses more than 50 names before it looks at each name (`lib/domain/playerNames.ts:25`). Each name is held to 2 to 60 characters by `playerSchema.shape.fullName` (`lib/domain/playerNames.ts:29`), and `create` validates each full row again (`lib/db/repo.ts:253`).
- **Slow regular expressions:** none. `lib/domain/playerNames.ts:16` uses an anchored pattern with no nested or overlapping repeats; `\s+` at lines 16 and 20 is a single repeat. All run in linear time for realistic input.
- **Output as text:** names and the error message that repeats a name are React text children or attribute values (`components/players/NamesBox.tsx:43`, `components/teams/Squad.tsx:40`, `:44`). The changed files use no raw HTML.
- **A refused list writes nothing:** the team check, duplicate check and all inserts share one `rw` transaction on `teams`, `players`, `squadMembers` and `outbox` (`lib/db/repo.ts:247-260`). The nested `create` calls join it, so an error on any row undoes all rows. A second tap or tab is checked against the rows the first one committed.
- **Logs:** `components/players/NamesBox.tsx:30` logs the team id and the error object, not the pasted text.

## Findings

### [NOTE] components/players/NamesBox.tsx:15 — Input: no limit on the size of the pasted text
**Code:** `const count = parseNames(text).length;`
**Attack:** a user pastes a very large text (for example a whole chat export) and their own tab becomes slow, because the text is split again on every render. Only that user is affected.
**Fix:** put `maxLength` on the textarea (`NamesBox.tsx:41`), about 5000. Note that the browser cuts a longer paste without a message, so set it well above 50 names of 60 characters.

### [NOTE] lib/domain/playerNames.ts:29 — Input: the refused name is repeated in full
**Code:** ``throw new PlayerNamesError(`A name must be 2 to 60 characters. Check "${name}".`);``
**Attack:** a user pastes a long paragraph with no line break or comma, and the whole paragraph is shown in the error. It is shown as text, so nothing runs.
**Fix:** shorten `name` in the message, for example to 60 characters.

### [NOTE] lib/domain/playerNames.ts:20 — Input: hidden Unicode characters pass the duplicate and length checks
**Code:** `const same = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();`
**Attack:** a list copied from a chat holds a name with a zero-width character (U+200B) or a different Unicode form. It looks the same as a name already in the squad but is added as a second player. A name made only of zero-width characters is accepted and shows as empty.
**Fix:** apply `.normalize('NFC')` and remove zero-width and direction control characters in `parseNames` and `same`. The single player form accepts the same characters today, so a fix in the shared schema would cover both.

### [NOTE] lib/domain/playerNames.ts:16 — Threat model: pasted lists can carry personal data that is not a name
**Code:** `.map((line) => line.trim().replace(/^(?:\d+[.)\s]|[-*•])\s*/, '').replace(/\s+/g, ' ').trim())`
**Attack:** a team list copied from a chat has phone numbers next to the names. A line of 60 characters or less is stored as the player's full name, and is seen by anyone who is later shown the squad.
**Fix:** consider refusing a name that contains a long run of digits, or tell the user under the box to paste names only.

## Requirements

- **SR-28** met. The limit, schema, duplicate and already-in-squad checks run inside `addPlayers` (`lib/db/repo.ts:244-261`). Unit tests in `lib/db/repo.test.ts` ("SR-28: many players at once") cover a bad name, a name twice, a name already in the squad, 51 names and an archived team, and check that the player count and outbox count do not change.
- **SR-16** met. JSX text only; `e2e/names-box.spec.ts` adds `<img src=x onerror=alert(1)>` as a name and checks that no image element appears.
- **SR-17** met. The names are checked with `playerSchema.shape.fullName`, and every row goes through `create`, which validates with the shared schemas.

The tests were read, not run.

## Threat model gaps

Nothing missing that changes the verdict. `security-requirements.md` could also name player names as personal data, the outbox as a second copy of them, and the slow-tab case from a very large paste. No new requirement is needed for this change.

## Verdict Rationale

The write path enforces the limits itself and is all or nothing, the regular expressions are safe, and names are shown only as text. The four notes are cheap hardening. None lets an attacker read or change data they should not, run code or take over an account.
