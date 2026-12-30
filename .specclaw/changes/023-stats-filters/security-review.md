# Security Report: 023-stats-filters

**Reviewed:** 2026-12-30
**Model:** claude-sonnet-5-6
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** the career figures and the last innings of each player.
- **Entry points:** stored rows of matches, events, teams and tournaments; saved figures in `meta`; names typed by users; the chosen filter.
- **Trust boundaries:** stored rows into the figures; names into the page. There is no server, so only the device data and typed names come in.

## Summary

6 findings: 0 BLOCK, 2 WARN, 4 NOTE.

No separate security rules block was given. The review uses the threat model, SR-37, SR-36 and SR-16. No tests were run. This is a code read.

## Findings

### [WARN] lib/db/pointsTable.ts:57 — SR-37 (a finished match without a ball is broken)
**Code:** `if (saved && isCurrent(saved, match, result)) return { teamA, teamB, result, innings: saved.innings, players: saved.players, at: saved.at };`
**Attack:** The ball rows of a finished match are lost or removed on the device, but its saved figures stay. No ball is read, so the player page shows the record and the last innings as correct. `lib/db/pointsTable.test.ts:44-46` shows that the figures are used when the events table is empty. The app itself never removes event rows, so this needs damaged or edited device data.
**Fix:** In `loadCareer`, check that each counted match still has one live ball (stop at the first one found). Or change the text of SR-37 to say that the check is made when the figures are worked out.

### [WARN] lib/db/career.test.ts:134 — SR-37 (the "without a ball" clause has no test)
**Code:** `it('AC-139 (SR-36): names a finished match of the player that cannot be counted, and gives no record', async () => {`
**Attack:** A later change weakens the result check, a finished match with no ball is then counted, and no test fails. AC-142 asks for a unit test of this case. Today the case is refused only when the figures are replayed, by `sameResult` (`lib/db/pointsTable.ts:28`), because a replay without balls has no result. The throw `'is finished but has no ball'` (`lib/db/matchStore.ts:52`) has no test in the files read.
**Fix:** In the `refused` cases, delete `figures:<id>` and all events of the match, expect `broken`, then put the events back. The expected message is `not the result of its balls`.

### [NOTE] lib/db/career.test.ts:139 — SR-37 (no test uses a filter)
**Code:** `expect(await loadCareer(one), why).toMatchObject({ broken: { id }, name });`
**Attack:** A later change moves the filter into `loadCareer`, and a filter then hides a broken match. Today the code is safe: `loadCareer` takes no filter and checks all finished matches, and `components/players/Career.tsx:40` returns the error before the filter is applied at line 54.
**Fix:** Add an e2e step: choose a filter, break a match outside that filter, and expect the alert.

### [NOTE] lib/db/career.ts:24 — SR-37 (time of the innings)
**Code:** `if (!at) throw new MatchDataError(m.id, null, 'its figures have no time');`
**Attack:** Edited saved figures have an `at` that is not a date. It passes this check, and the row shows a wrong date or a wrong place in the list. This line also has no test.
**Fix:** Refuse when `Number.isNaN(Date.parse(at))`, and add one case to the `refused` test.

### [NOTE] lib/db/career.ts:23 — SR-37 (tournament not stored)
**Code:** `if (!isPlayed(result)) return; // a walk-over`
**Attack:** A walk-over (or no result) match of a tournament that is not stored returns here, before the tournament check at line 28. It is not named as broken. It gives no figures, so no number is wrong.
**Fix:** Move the tournament check above this line, or say in SR-37 that it means played matches.

### [NOTE] lib/db/career.ts:32 — SR-37 (broken data shown with a default name)
**Code:** `const names = (await db.teams.bulkGet(ids)).map((t) => t?.name ?? 'Unknown team');`
**Attack:** A team row is missing and the saved figures are current. The match is not refused, and "Unknown team" shows in the filter list and in the last innings.
**Fix:** Treat a missing team of a counted match as broken.

## Requirements

- **SR-37**, clause by clause:

| Clause | Enforced | Proven by test |
| --- | --- | --- |
| A filter never hides a broken match | Yes. `lib/db/career.ts` has no filter input; `Career.tsx:40` returns before line 54 | Partly. No test uses a filter (NOTE) |
| The check covers all finished matches of the player before a filter | Yes. `career.ts:20-22` reads all matches with the player in an XI and counts each finished one. Removed matches are left out | Yes. `career.test.ts:136-157` |
| The time of an innings comes from its stored balls | Yes. `matchStore.ts:51-53` takes the first ball not undone; `FIGURES_VERSION` 4 makes old figures replay | Yes. `career.test.ts:116-132`, `pointsTable.test.ts:42` |
| A finished match without a ball is broken | **Partly.** Only when the figures are replayed (WARN) | **No** (WARN) |
| A finished match of a tournament that is not stored is broken | Yes for played matches (`career.ts:28`). Not for a walk-over (NOTE) | Yes. `career.test.ts:144-145`. An archived tournament still counts: `career.test.ts:107-110` |

Overall SR-37: **not fully met** (the "without a ball" clause).

- **SR-36:** met. The figures and `at` come from a replay of the stored balls, or from saved figures with the same version, match `rev` and result, as before. The version was raised to 4 (`matchStore.ts:44`), and `career.test.ts:78-91` shows that old figures are replayed. The limit of the saved figures is the first WARN.
- **SR-16:** met. `Career.tsx` puts names only in React text (options at lines 60-62, links at lines 24 and 43) and uses `encodeURIComponent` for the links. It has no `dangerouslySetInnerHTML`. `e2e/career.spec.ts:56` and `:111-119` show team names with HTML tags as text. No e2e uses a tag in a tournament name; React escapes it in the same way.

AC-62 (dependencies and key-shaped strings) was not part of the files given, so it was not checked.

## Verdict Rationale

No way was found for one person to read or change data, run code or take over an account. A normal broken match stops the whole record before any filter. The two warnings are about one clause of SR-37: a match with no balls is not seen while its saved figures are current, and no test covers the clause. Both need damaged data or a later code change, so they do not block.
