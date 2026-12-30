# Security Report: 004-player-stats

**Reviewed:** 2026-12-30
**Model:** claude-sonnet-5-6
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** the career figures of the players.
- **Entry points:** stored rows of matches and events, saved figures in `meta`, names typed by users, the `id` in the page address.
- **Trust boundaries:** stored rows into the figures; names into the page.

There is no server yet. Only a person who can use this browser profile, or a bug in the app, can change the stored rows.

## Summary

3 findings: 0 BLOCK, 0 WARN, 3 NOTE.

This review is from reading the code and the tests. No test was run, and the whole repository was not searched.

## Findings

### [NOTE] lib/db/pointsTable.ts:57 — SR-36 (stored balls)
**Code:** `if (saved && isCurrent(saved, match, result)) return { teamA, teamB, result, innings: saved.innings, players: saved.players };`
**Attack:** a person or a bug changes or removes balls, or changes the numbers in `figures:*`, and keeps the same version, `rev` and result. The career then shows the saved numbers and does not report a broken match.
**Fix:** no change now. SR-36 allows saved figures when these three agree. Keep `figures:*` on the device and never accept it from sync (005). Any sync that changes events must also change the match `rev`.

### [NOTE] lib/db/repo.ts:398 — SR-36 (team the player was not in)
**Code:** `(filter.playerId === undefined || m.xiA.includes(filter.playerId) || m.xiB.includes(filter.playerId)),`
**Attack:** a damaged match row loses the player from both XIs. The match is left out before any check, so the record shows lower numbers and no broken match. This follows FR-43 (only matches with the player in the XI), and needs a changed database.
**Fix:** optional. If this must be caught, also look for the player in the saved figures of matches outside the filter.

### [NOTE] lib/db/career.test.ts:102 — SR-36 (test cover)
**Code:** `await db.meta.put({ ...saved, value: { ...figures, players: { ...figures.players, bat: figures.players.bat.map((x) => ({ ...x, team: bees })) } } });`
**Attack:** a later edit drops `...players.bowl` or `...players.field` from the check at `lib/db/career.ts:20`. All tests still pass, and wrong bowling or fielding figures can be counted.
**Fix:** add one case that changes the team only in `bowl`, and one only in `field`.

## Requirements

### SR-36: met

| Clause | Enforced in | Proven by |
|---|---|---|
| Only finished matches | `lib/db/pointsTable.ts:63` (no `scheduled` or `live`), `lib/db/career.ts:18` (no walk-over) | `lib/db/career.test.ts:30-42` (in progress, Undo), `:63-70` (walk-over) |
| Only from the stored balls | `lib/db/pointsTable.ts:26-30`, `:57-58` | `lib/db/career.test.ts:80`. See NOTE 1 |
| Saved figures: version must agree | `lib/db/pointsTable.ts:23` | `lib/db/career.test.ts:72-83` |
| Saved figures: `rev` must agree | `lib/db/pointsTable.ts:23` | Shared code only: `lib/db/pointsTable.test.ts:50-52`, `lib/db/leaders.test.ts:71-73` |
| Saved figures: result must agree | `lib/db/pointsTable.ts:16-17`, `:23` | `lib/db/career.test.ts:99-100`, `e2e/career.spec.ts:52-57` |
| Broken: no result | `lib/db/pointsTable.ts:52` | `lib/db/career.test.ts:97-98` |
| Broken: another result than its balls | `lib/db/pointsTable.ts:28`, `:54` (walk-over with balls) | `lib/db/career.test.ts:99-100`; walk-over with balls in `lib/db/pointsTable.test.ts:95-96` |
| Broken: figures for a team the player was not in | `lib/db/career.ts:19-21` | `lib/db/career.test.ts:101-103` (batting only, see NOTE 3) |
| Then there is no record | `lib/db/career.ts:24-26`, `components/players/Career.tsx:9-14` | `lib/db/career.test.ts:92`, `e2e/career.spec.ts:57` |
| The page names the match | `lib/db/career.ts:25-26`, `components/players/Career.tsx:12` | `e2e/career.spec.ts:54-56` |

Also checked:
- A database error is not reported as a broken match and does not give a part record (`lib/db/pointsTable.ts:68`).
- When the page changes to another player, the old record is not shown (`lib/db/hooks.ts:52-62`).

### SR-16 (names show as text): met

- The new name output is the match link in the error bar (`components/players/Career.tsx:12`). React shows it as text, and the id in the address is encoded.
- `e2e/career.spec.ts:20` and `:56` use the team name `<b>Team</b> 2` and check that the link shows it as typed.
- The player name (`app/player/page.tsx:46`) and team names (`:82`) are also shown as text.
- No `dangerouslySetInnerHTML` in the changed screen files that were read.
- Long names wrap in the error bar (`app/globals.css:74`). The sideways scroll check at `e2e/career.spec.ts:46` runs on the record, not on the error bar.

## Verdict Rationale

Every clause of SR-36 is enforced in the code and has a test, some of them through tests of the shared points table and leaders code. SR-16 is met. The three notes need a changed or damaged database, or a later code change, so none of them blocks this change.
