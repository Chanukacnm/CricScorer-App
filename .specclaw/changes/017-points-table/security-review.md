# Security Review: 017-points-table

**Reviewed:** 2026-12-29
**Model:** claude-sonnet-5-6
**Stage:** verify (whole change)
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** the points table (it decides who wins the league) and the saved figures of each finished match.
- **Entry points:** the `id` in the address of `/tournament`; the stored tournament, team, match and ball rows; the new `figures:<matchId>` rows in the `meta` table.
- **Trust boundaries:** stored rows into the page and into the console. The app has no server, so today only the app and the owner of the device can change these rows. Change 005 adds a second writer.

## Summary

7 findings: 0 BLOCK, 2 WARN, 5 INFO.

The review was done by reading code. No test, build or scan was run.

## Findings

### [WARN] lib/db/pointsTable.ts:24 — SR-31 (Integrity): saved figures are counted without a check of the balls
**Code:** `if (saved?.rev === match.rev && sameResult(saved.result, result)) return { teamA, teamB, result, innings: saved.innings };`
**Attack:** The balls of a finished match are lost, damaged or changed, but the match row stays the same. The table still counts the match with the old figures and shows no error. The test at `lib/db/pointsTable.test.ts:86-89` clears all balls and expects the same table.
**Detail:** The second sentence of SR-31 allows this cache. The first sentence says that a match whose balls cannot be replayed is never counted. The two sentences do not agree when figures exist. The check is the `rev` of the match row, and a change of balls alone does not change it. `saveAction` changes the row on finish and on Undo (`lib/db/matchStore.ts:143-146`), so the scoring screen is safe. `appendEvent` and `undoLastEvent` (`lib/db/repo.ts:264`, `:290`) write balls without the match row. `syncLegacyMatch` uses them and updates the row only when the status or result changes (`lib/db/legacy.ts:535-539`). The matches that the old path creates have `tournamentId: null` (`lib/db/legacy.ts:288`), so they are not in a table. Callers of these functions were not searched.
**Fix:** Either change SR-31 to accept this limit for this device, or also save a mark of the balls (count of events plus count of undone events) and compare it. 005 must do one of these (see below).

### [WARN] lib/db/pointsTable.ts:41 — SR-31 and SR-17: some broken records stop the whole page and do not name the match
**Code:** `if (!(e instanceof MatchDataError)) throw e;`
**Attack:** A bad row reaches the device (today only by editing storage; after 005 also from another client). The whole tournament page changes to "This page cannot be shown". The user cannot find the match by name, and cannot use Edit, Archive or Fixtures. No wrong table is shown.
**Detail:** Three paths do not give a `MatchDataError`:
- A `walk_over` whose winner is not one of the two teams returns at `lib/db/pointsTable.ts:21` without a check, and `standings` throws a plain `Error` (`lib/domain/standings.ts:36`).
- Saved figures are read with a type cast and no schema (`lib/db/pointsTable.ts:23`, `as Figures | undefined`). A missing or short `innings` throws a plain error. Runs and balls that are not numbers are not refused.
- A ball row with a missing `payload` gives a `TypeError` in the engine (`lib/domain/engine.ts:136-139`), because event rows are not checked with the shared schema when they are read.

**Fix:** In `finishedMatch`, check that the winner is `teamA` or `teamB`. Check the saved figures with a zod schema (two innings, the two teams of the match, whole numbers of 0 or more) and replay the balls if the check fails. For any other error from one match, also return `{ broken: match }`.

### [INFO] lib/db/pointsTable.ts:21 — SR-31: results without a winner from balls are trusted
**Code:** `if (result.kind !== 'win' && result.kind !== 'tie') return { teamA, teamB, result, innings: [] };`
**Attack:** A row is changed from a win to `no_result`, `abandoned` or `walk_over`. The table uses it and does not read the balls.
**Detail:** This is needed for the design, because the scorer decides these results. No screen writes them yet. The change that adds that screen should store the decision as an event and compare it here.

### [INFO] lib/db/pointsTable.ts:37 — AC-20: a match with status `abandoned` is not read
**Code:** `for (const m of await listMatches({ tournamentId, status: 'completed' })) {`
**Attack:** No attack today. `abandoned` is an allowed match status (`lib/domain/schemas.ts:39`). If a later change or the sync writes it, the match is left out with no message.
**Fix:** The change that writes abandoned matches must use status `completed`, or this query must include `abandoned`.

### [INFO] lib/domain/engine.ts:95 — SR-31: a missing event is not always found (engine is not changed by 017)
**Code:** `for (const e of live) {`
**Attack:** One ball in the middle of an over is missing. Replay does not check that the `seq` numbers have no gap. The later balls can still fit, and the winner can stay the same, so wrong runs and balls are counted. The unit test covers one case where replay does fail.
**Fix:** In 005, do not count a match until all its events are received. A check of `seq` gaps can do this.

### [INFO] lib/domain/engine.ts:104 — Logging: one error text has a team name
**Code:** ``return i >= 0 ? i : fail(`player ${id} is not in the playing XI of ${cfg.teams[key].name}`);``
**Attack:** A user shares a console copy. It can show a team name that the user typed. Player names are not logged. Other messages have ids only.
**Fix:** Optional. Use the team id in this message.

### [INFO] components/tournaments/PointsTable.tsx:19 — the match id is not encoded in the link
**Code:** ``<Link href={`/match?id=${id}`}>``
**Attack:** No attack today, because ids are UUIDs (`lib/domain/schemas.ts:15`) and the link stays inside the app. A synced id that was not checked could add query values.
**Fix:** Use `encodeURIComponent(id)`, as `app/tournament/page.tsx:46` does for team ids.

## Requirements

- **SR-31: met for the balls path, met in part when figures are saved.**
  - Stored result is not the result of the balls: met. Code `lib/db/pointsTable.ts:26`, and `:24` also compares the saved result. Unit test `lib/db/pointsTable.test.ts:117-122`, including a changed result with the same `rev`. Browser test `e2e/points-table.spec.ts:58-81`.
  - Balls cannot be replayed: met when the balls are read. Unit test `lib/db/pointsTable.test.ts:126-129` (it clears `meta` first). Not met when figures are saved (WARN 1).
  - Error names the match and no table: met for `MatchDataError`. `lib/db/pointsTable.ts:40-43`, `components/tournaments/PointsTable.tsx:15-21`. Not met for other errors (WARN 2).
  - Saved figures used only while the match row is unchanged: met. `lib/db/pointsTable.ts:24`. Test `lib/db/pointsTable.test.ts:91-95`.
- **SR-16: met.** Names are React text (`components/tournaments/PointsTable.tsx:19`, `:31`; `app/tournament/page.tsx:37`, `:46`). The changed files have no `dangerouslySetInnerHTML`. `e2e/points-table.spec.ts:36` and `:41` check that a name written as an image tag shows as text and makes no image. The broken record message is not tested with such a name, but it uses the same text output.
- **SR-17: met for stored entity rows that this change writes.** The match update goes through `update`, which validates. The new `meta` row has no shared schema (part of WARN 2).

## Other checks

- **Nothing personal is logged:** met for player names. `lib/db/pointsTable.ts:42` logs the error with match, team, player and event ids. See the INFO on `engine.ts:104`.
- **Data stays on the device:** `db.meta.put` at `lib/db/matchStore.ts:145` adds no outbox row, so the figures are not uploaded.
- **One snapshot:** the table is read in one read transaction (`lib/db/pointsTable.ts:33`), and the figures are written in the transaction of the last ball.
- **Secrets:** none seen in the files read.

## What change 005 (sync server) must check again

1. Saved figures can be old after a pull. Another device can send a match row with the same `rev` and winner but other balls, or send balls without the match row. When a pull writes a match or any of its events, delete `figures:<matchId>` in the same transaction.
2. The `rev` number alone does not identify one version of a row when two devices edit it. Do not rely on it for the cache after sync.
3. Figures are local. The server and other devices must compute them from balls, and must never accept figures from a client.
4. Validate every pulled match and event with the shared schemas. Check on the server that the result winner is `teamA` or `teamB`, that both teams are in the tournament, and that the result agrees with the balls.
5. Do not count a match while its events are only partly received (gaps in `seq`).
6. Decide who can set `no_result`, `abandoned` and `walk_over`, and record who did it, because these change points without balls.
7. Only the creator and invited co-admins may write a tournament, its matches and its balls (row level security). The device checks are not enough.
8. A bad row from another user must not stop the whole tournament page for everyone (WARN 2).

## Verdict Rationale

APPROVED_WITH_NOTES. There is no path in this change, for the app as it is now, that lets another person read or change data, run code or take over an account. Names show as text and player names are not logged. The two warnings need changed or damaged storage today. They become more important with 005, when rows can come from another device.
