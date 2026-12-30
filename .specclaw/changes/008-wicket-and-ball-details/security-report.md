# Security Report: 008-wicket-and-ball-details

**Reviewed:** 2026-12-30
**Model:** claude-sonnet-5-6
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** dismissals, bowler figures and the stored balls of a match; the page that shows a note.
- **Entry points:** the wicket panel, the run buttons and keys, the note input, and the `Change` given to `saveAction`.
- **Trust boundaries:** scorer input into stored events; stored text into the page. There is no server and no login, so "crafted input" means code that already runs in this browser origin.

## Summary

1 finding: 0 BLOCK, 1 WARN, 0 NOTE.

No preset or review-pack rules were given to this review. Findings are checked against the security requirements. Nothing was run (no tests, no build).

## Findings

### [WARN] lib/db/matchStore.ts:154 — SR-24: a new row that repeats an id gets past the free hit check
**Code:** `for (const e of rows) await inside(put(db, 'matchEvents', e, 'upsert'));`

`put` uses `db.table(table).put(row)` (lib/db/repo.ts:133) and `id` is the primary key (lib/db/schema.ts:89). The check of new rows at lib/db/matchStore.ts:151-153 looks at `matchId`, `seq` and `deletedAt`, but not at `id`. So a new row with a used `id` replaces the old row. `after = [...before, ...rows]` (line 155) still holds both. The replay at line 158 and the free hit at lines 161-162 then come from a list that is not what gets stored.

**Attack:** A script in this origin (not the app screens, which use `crypto.randomUUID()` at lib/db/matchStore.ts:33) stores a no ball. It then calls `saveAction` with two rows that have the same `id`: a dot ball, then a "bowled" ball. The replay sees the dot ball first, so the wicket is not on a free hit and is accepted. The second `put` replaces the dot ball. The database now holds a "bowled" wicket directly after the no ball. The same works with one new row that reuses the `id` of a stored legal ball. A reused `id` can also replace a ball of another match.

The risk is low today: such a script can also write IndexedDB directly. It matters when rows come from somewhere else (import or sync). The `put` itself is older than this change; SR-24 now depends on it.

**Fix:** Write new event rows with `add`, not `put` (the outbox row stays as now). A used `id` then fails and the whole transaction is rolled back. Add one test: two new rows with one `id` are refused and nothing is written.

## Checked, no finding

- **Every refusal still rolls back.** All writes and all refusals are inside the one `rw` transaction (lib/db/matchStore.ts:136-172), and no error is caught inside it. This covers: match not found or not started (138-139), stale version (141), undo of an older event (145), wrong row (149-153), failed write (154), failed replay (158), `refuseWicket` (162), and the later knockout steps (166-169). Between the writes and line 162 there are only database reads and the pure replay. Tests for "nothing written": lib/db/matchStore.test.ts:135-136, 147-148, 154-155, 163-164.
- **New events map to the right replayed balls.** New rows must have `seq` equal to `from + i`, after every stored row, and `deletedAt === null` (lib/db/matchStore.ts:149-153). Replay sorts by `seq` (lib/domain/engine.ts:81-82), puts each live ball into exactly one innings (lib/domain/engine.ts:129-133, 159) or throws. So the last N balls are the N new balls, also over an innings break. A wrong `seq` or `matchId` is refused. With no new ball, `slice(-0)` returns all balls but the loop over `added` is empty. The only gap found is the repeated `id` above.
- **The free hit comes from stored balls, not from the caller.** The payload schema is strict and has no free hit field (lib/domain/schemas.ts:190-199).
- **A `Change` with both `undo` and `add`** takes the undo branch and writes no new row (lib/db/matchStore.ts:144).

## Requirements

- **SR-24 (free hit part):** met for every save the app makes; not met for crafted rows that repeat an `id` (the WARN above). Refused when the action is made (lib/domain/actions.ts:49) and again at save (lib/db/matchStore.ts:159-163, lib/domain/actions.ts:28). The free hit is set by the replay (lib/domain/engine.ts:143, 162). Replay does not refuse, so older balls still open (lib/db/matchStore.test.ts:169-186).
- **SR-7 (note at most 140 at save):** met. `commentary: text(1, MAX_NOTE).optional()` (lib/domain/schemas.ts:198) is checked by `validate` before any write (lib/db/matchStore.ts:150). The input also has `maxLength={MAX_NOTE}` (components/scoring/NoteField.tsx:9). Test: lib/db/matchStore.test.ts:159-167.
- **SR-16 (note as plain text):** met. The note is JSX text, `<small>{l.e.note}</small>` (components/scoring/Side.tsx:64). No `dangerouslySetInnerHTML` in Side, Pad, Scorer, WicketPanel or NoteField. Test with HTML characters: e2e/ball-details.spec.ts:38-45.

## Not covered

- Only the files named for this change, `lib/db/{repo,schema,legacy,matchSaver}.ts` and four change records (spec, design, security-requirements, tasks) were read. The rest of the repository was not searched.
- `syncLegacyMatch` (lib/db/legacy.ts:525) can also append balls and does not call `refuseWicket`. This review did not search for callers. Please confirm that no screen still uses it.
- Dependencies were not checked (the design says none were added). No key-shaped string was seen in the change records that were read.

## Verdict Rationale

The free hit rule is checked again at save, from the app's own replay, and every refusal is inside the transaction that writes. The note is limited at save and shown as text. The one weakness needs code that already runs in the app's origin and builds rows with a repeated `id`, so it does not block. It is cheap to close.
