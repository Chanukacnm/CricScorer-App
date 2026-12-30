# Security Report: 020-tournament-leaders

**Reviewed:** 2026-12-30
**Model:** Claude Sonnet 5.6 (claude-sonnet-5-6)
**Verdict:** APPROVED_WITH_NOTES

This is a code read only. No test, build or scanner was run. No preset or review-pack Security rules block was given, so the checks are SR-35, SR-16, SR-31, the project constraints in `context.md` and the specclaw surface.

## Threat Model

- **Assets:** the figures of the players and the points table.
- **Entry points:** stored rows of matches, events, players and `meta` figures; team and player names typed by users; the tournament id in the page URL.
- **Trust boundaries:** stored rows into the figures; names and ids into the page. There is no server or login yet, so only a person with access to the device (or a bug) can change stored rows. Change 005 adds a second source of rows.

## Summary

5 findings: 0 BLOCK, 1 WARN, 4 NOTE

## Findings

### [WARN] lib/db/pointsTable.ts:24 — SR-35 (another result than its balls)
**Code:** `if (result.kind !== 'win' && result.kind !== 'tie') return { teamA, teamB, result, innings: [], players: { bat: [], bowl: [] } };`
**Attack:** A played match whose stored result is changed to `walk_over` or `no_result` (edited storage, or a bad pulled row after 005) is never compared with its balls. All its figures leave the lists and no match is named. The app itself sets a walk-over only on a match that has not started (`lib/db/knockout.ts:105-109`), so this needs a damaged or edited row.
**Fix:** Before this early return, read the events of the match and throw `MatchDataError` if any ball with `deletedAt === null` exists. A real walk-over has no events, so the cost is small. Change 010 must revisit this for `no_result`. Add this case to the SR-35 test.

### [NOTE] lib/db/leaders.ts:20 — SR-35 (team that is not in the tournament)
**Code:** `const stranger = [m.teamA, m.teamB].find((id) => !found.teams.some((t) => t.id === id));`
**Attack:** Only the teams of the match row are checked, not the `team` ids in the saved figures. A saved row with a wrong team id, and the same `rev` and result, shows `Unknown team` (`components/tournaments/Leaders.tsx:14`) instead of failing. It needs edited storage.
**Fix:** In the same callback, throw `MatchDataError` when a figure has a `team` that is not `m.teamA` or `m.teamB`.

### [NOTE] components/tournaments/Leaders.tsx:20 — Links built from ids
**Code:** `<Link href={`/match?id=${id}`}>`
**Attack:** A stored match id with `&` or `#` would add to or cut the query string. The path is fixed, so the link stays in this app. It is different from line 41, which encodes the player id.
**Fix:** Use `encodeURIComponent(id)`.

### [NOTE] lib/db/leaders.test.ts:55 — SR-35 (rev and result of saved figures)
**Code:** `it('uses the saved figures, and replays the balls when they are missing or old', async () => {`
**Attack:** No direct attack. This test covers a missing row and an old version. It does not cover a saved row with a different `rev` or result, so a later change could drop one of these checks (`lib/db/pointsTable.ts:27`) without a failure here. I did not read the points table unit tests.
**Fix:** Store a row with changed players and a wrong `rev`, then one with a wrong result, and expect the lists from the balls.

### [NOTE] .specclaw/changes/020-tournament-leaders/design.md:14 — SR-35 (note for 005)
**Code:** ``- **For 005:** delete `figures:*` when a match comes from the server, and never accept them from a client.``
**Attack:** Events can arrive without a change of the match row. Then `rev` and result still agree, and old saved figures are used although the balls changed.
**Fix:** In 005, delete `figures:<matchId>` when a match **or any of its events** is pulled, in the same transaction.

## Requirements

- **SR-35: met except for one case (WARN above).** Saved figures are used only when `v`, `rev` and result agree (`lib/db/pointsTable.ts:26-27`). No result, a result that differs from the balls for `win` or `tie`, a team outside the tournament and a missing player give no lists and name the match (`lib/db/leaders.ts:19-29`, `Leaders.tsx:16-22`, `leaders.test.ts:71-90`, `e2e/leaders.spec.ts:53-72`). Not met when the stored result is `walk_over` or `no_result` but the match has balls.
- **SR-16: met.** Names are React text (`Leaders.tsx:20,41,42`). The table label comes from fixed titles. No `dangerouslySetInnerHTML` in the changed files. `e2e/leaders.spec.ts:20-33` uses an HTML-like name and checks that no `img` appears.
- **SR-31: met.** The points table uses the same `countMatches` and returns `broken` with no table (`lib/db/pointsTable.ts:55-60`, `e2e/points-table.spec.ts:58-71`).

## Other checks

- **Database errors:** `Dexie.DexieError` is thrown again (`pointsTable.ts:40`), so a database failure is not reported as a broken match.
- **Saved data:** figures hold ids and numbers only, no names (`lib/domain/leaders.ts:5-7`). An archived player has no link (`Leaders.tsx:41`).
- **Public repo:** I saw no key, token or real personal data in the files I read. Test names are invented. The changed files show no new package import. I could not scan the whole `.specclaw/changes/` tree or compare the lockfile, so AC-62 still needs `npm run check`.

## Verdict Rationale

The change adds no network path, no login path and no new dependency that I could see. Names show as text and player links are encoded. The one WARN needs a damaged or edited stored row, and it can only leave a match out of the lists. It does not expose data or run code. The fix is small and is best done before 005 adds rows from a server.

## After the review

- WARN fixed: a walk-over, no result or abandoned match that has balls is refused and named, in the points table too. Tests added.
- Team ids of saved figures are checked against the teams of the match (test added).
- The match id in the link of the leaders is encoded.
- Tests added for saved figures with a wrong `rev` and a wrong result.
- `design.md` says for 005 that figures go away when an event is pulled too.
