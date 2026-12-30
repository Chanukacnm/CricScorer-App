# Code Review Report: 023-stats-filters

**Reviewed:** 2026-12-30
**Model:** Claude Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

6 findings: 0 BLOCK, 3 WARN, 3 NOTE.

This review only read the code. It did not build, run tests or start Playwright.

## Findings

### [WARN] lib/db/matchStore.ts:53 (with lib/db/repo.ts:272-277, lib/db/legacy.ts:298) — Correctness
**Quote:** `return { innings: inningsScores(s), players: playerFigures(s), at: first.createdAt };`
**Problem:** A match moved from the old version 1 data gets its events from `appendEvent`, which sets `createdAt: ts` (the time now). So `at` is the time of the move, not the time of the first ball. Failure: a match was played in October. The app is updated and opened on 30 December. The player page shows the match as "30 Dec 2026" and puts it above matches that were really played later than October. The spec edge case speaks only of a match "scored later", not of a moved match.
**Fix:** The old data has no time, so the real day cannot be found. Either show no date for a moved match (the move is recorded in `meta`, key `legacyMigration.cricscorer.v1`), or add this as a stated assumption in the spec and get it approved. An old match that was still open and finished after the move has the same problem.

### [WARN] lib/db/career.test.ts:134 — Test quality (AC-142, SR-37)
**Quote:** `it('AC-139 (SR-36): names a finished match of the player that cannot be counted, and gives no record', ...`
**Problem:** AC-142 says "A finished match without a ball, or of a tournament that is not stored, is broken (unit)". Only the tournament part has a test (`'its tournament was not found'`). No test removes the balls of a finished match before `loadCareer`. The two new checks `'is finished but has no ball'` (matchStore.ts:52) and `'its figures have no time'` (career.ts:24) have no test. If both are deleted, or a fallback such as `at: first?.createdAt ?? s.cfg.id` is added, the tests still pass. By reading the code, a match without balls is refused today by the result check in `replayed`.
**Fix:** Add one case to this test: delete the events and the saved figures of the match, then expect `broken`. Add one case with saved version 4 figures without `at`.

### [WARN] lib/db/career.ts:32 — Correctness (fail loud)
**Quote:** `const names = (await db.teams.bulkGet(ids)).map((t) => t?.name ?? 'Unknown team');`
**Problem:** This fallback was used only for the name of a broken match. Now it also names teams of good matches. Failure: the row of an opponent team is missing and the saved figures are current. `finishedMatch` does not read the teams, so the match is not broken. The page shows "Unknown team" in the table and in the "Show" list. The same match is broken (`team ... not found`) when its figures must be replayed. So the result depends on the cache.
**Fix:** Keep the fallback for the `broken` name only. For a good match, a missing team should make the match broken. Teams are only soft-deleted, so this needs damaged data.

### [NOTE] components/players/Career.tsx:54 — FR-44
**Quote:** `const filter = keys.has(chosen) ? chosen : 'all';`
**Problem:** The screen shows "All matches", but `chosen` still holds the old filter. Failure: the user chooses a tournament. Another tab does Undo on its only match, so the page shows all matches. The other tab then scores the ball again. The page changes back to the tournament filter, without any action of the user. The e2e test stops after the Undo, so it does not see this.
**Suggestion:** `if (chosen !== 'all' && !keys.has(chosen)) setChosen('all');` during render.

### [NOTE] components/players/Career.tsx:51 — Accessibility
**Quote:** `['Team', [...teams].map(([id, name]): [string, string] => [`team:${id}`, name]).sort(...)],`
**Problem:** Team names are unique only among teams that are not archived. If a team was archived and a new team got the same name, the list has two equal options and the user cannot tell them apart. Tournaments have the start date for this; teams have nothing.

### [NOTE] components/players/Career.tsx:65 — Accessibility
**Quote:** `<p role="status">{record.matches === 1 ? '1 match' : `${record.matches} matches`}</p>`
**Problem:** A screen reader announces this only when the text changes. When the user moves between two filters that both have "1 match", nothing is announced, although all figures changed.

## Checked, no finding

- **FR-44:** one filter, "All matches" first; choices only from finished (won or tied) matches; start date after the tournament name; team of that match from `xiA`/`teamA`; the filter changes count, figures and last innings; fall back to all; at most 10 rows, no row without batting and bowling; newest first by `at`; batting and bowling text with "*".
- **First ball:** events are in `seq` order in both callers, and undone balls are skipped. After Undo of the last ball and a new end, the first live ball stays the same.
- **FIGURES_VERSION 4:** `isCurrent` refuses version 3 rows, so they are replayed; `keepFigures` stores them again once.
- **loadCareer:** walk-over is left out before the time check; archived tournaments are still found; a missing tournament of a counted match is broken; the broken check covers all matches before any filter.
- **React:** hook order is correct; `key={playerId}` resets the filter for another player.
- **D8 design:** the code follows `design.md`.
- **D9 scope:** all changed source files are in `tasks.md`. No new dependency. No dead code found.

## Verdict Rationale

There is no BLOCK. The filters and the last innings follow FR-44 for matches scored in this app. The main points to fix or to accept before the PR are the wrong date for matches moved from the old version, the missing test for part of AC-142, and the "Unknown team" fallback for good matches.
