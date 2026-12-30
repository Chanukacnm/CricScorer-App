# Code Review Report: 020-tournament-leaders

**Reviewed:** 2026-12-30
**Model:** Claude Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

5 findings: 0 BLOCK, 2 WARN, 3 NOTE.

Run: `lib/domain/leaders.test.ts` (12 passed), `lib/db/leaders.test.ts` (4 passed), `lib/db/pointsTable.test.ts` (6 passed). No build, Playwright or server was run.

Checked and found right:
- Runs, balls, sixes, wickets and runs given come from `calc`, as on the scorecard.
- The seven orders match FR-42. Equal ratios give equal numbers, so shared places work. `place` and `more` are right, also with fewer than five players.
- `countMatches` behaves as the old points table loop did: same filter, same database error rethrow, same message text, same `{ broken }` result.
- Saved figures are used only with the same version, `rev` and result.
- The read transaction of `loadLeaders` names every table it reads.

## Findings

### [WARN] lib/db/matchStore.ts:44 and lib/db/pointsTable.ts:27 - Correctness (performance, NFR-2)
**Quoted:** `export const FIGURES_VERSION = 2;` and `if (saved?.v === FIGURES_VERSION && saved.rev === match.rev && ...`
**Problem:** The new version rejects every figure saved by 017 to 019, also in the points table, although the `innings` in those rows are still right. Nothing writes the figures again. `design.md:7` says this cost was accepted in 017, but 017 accepted it for matches that had no saved figures, not for all matches finished until now.
**Failing case:** A device has a 32-team league with 496 finished matches saved with `v: 1`. After the update, each visit to the tournament page replays all balls, for the points table and again for the leaders (two live queries). 017 measured about 9 s for one such replay. NFR-2 allows 500 ms. It stays slow for this tournament for ever.
**Fix:** Let the points table use `v: 1` rows too (its `innings` did not change). For the leaders, save the new figures after a replay, in a separate `rw` step after the read transaction, only if the match still has the same `rev`. If this is not worth it because the live data is small, write that in `design.md`.

### [WARN] lib/domain/leaders.test.ts:20-23 - Test quality
**Quoted:** `match([bat('Ann', 50, 30, 2), bat('Bob', 45, 20, 3, false), ...` followed by `match([bat('Ann', 10, 10), bat('Bob', 15, 10, 1), ...`
**Problem:** Each player who has two innings or two spells has the best one in the first match. No test fails if a later, better one does not replace it.
**Failing case:** Change `lib/domain/leaders.ts` to `if (!x.high) x.high = f;` and `if (!x.best) x.best = f;`. By reading the tests, all still pass. "Highest score" and "Best bowling" would then show the first innings of each player.
**Fix:** Add one case where the second match is better, for example A makes 10 and then 50, and B takes 1/30 and then 3/10. Expect 50 and 3/10.

### [NOTE] components/tournaments/Leaders.tsx:33-34 - Accessibility
**Quoted:** `<table className="leaders" aria-label={LEADER_LISTS[list].title}>` then `<tbody>`
**Problem:** The table has no column headers. A screen reader reads "1", a name and "7 (2 balls)" without saying that the first is the place. The points table has a `thead`.
**Suggestion:** Add a `thead` with "Place", "Player" and the list title (`th scope="col"`), shown or visually hidden.

### [NOTE] components/tournaments/Leaders.tsx:23 and lib/db/leaders.ts:29 - Correctness (edge case)
**Quoted:** `data?.finished === 0` and `finished: done.length`
**Problem:** `finished` also counts walk-overs, which FR-41 says do not count.
**Failing case:** A knockout where the only result is a walk-over shows the list select with "Nobody has scored a run yet." and not "The leaders start after the first finished match."
**Suggestion:** Count only the matches that have figures: `finished: done.filter((p) => p.bat.length).length`. Then update the expected `finished: 1` at `lib/db/leaders.test.ts` in the walk-over test.

### [NOTE] lib/db/leaders.test.ts and e2e/leaders.spec.ts - Test quality
**Quoted:** `await archive('players', l.players.get(bees)![0]);`
**Problem:** The test archives a player and checks only the name. No test checks that the page shows an archived player without a link (spec edge case). Removing `p.deletedAt === null ?` at `components/tournaments/Leaders.tsx` would not fail a test.
**Suggestion:** In the league e2e test, or a component test, check that an archived player has no link.

## Other dimensions

- Security: names show as text. No `dangerouslySetInnerHTML`, no new dependency.
- Design adherence: the code follows `design.md`.
- Scope: `e2e/helpers.ts` and `e2e/points-table.spec.ts` are not in the file lists of `tasks.md`. The change is right: `breakResult` moved to the helpers, and the leaders add a second message for a broken match.
- Simplicity, naming, complexity, dead code, one-liners: nothing to report.

## Verdict Rationale

I found no wrong figure, wrong order or wrong shared place, and the points table behaves as before. No finding blocks the PR. Decide on the first WARN before release if real devices already hold many finished tournament matches.

## After the review

- WARN 1 fixed: `keepFigures` stores missing and old figures once (AC-135), with a test.
- WARN 2 fixed: a test where the best innings and the best spell come in a later match.
- NOTE 3 fixed: the table has column headers.
- NOTE 4 fixed: `finished` counts only matches that were played.
- NOTE 5 fixed: the browser test archives a player and checks that the name has no link.
