# Code Review Report: 004-player-stats

**Reviewed:** 2026-12-30
**Model:** claude-sonnet-5-6
**Verdict:** APPROVED_WITH_NOTES

## Summary

7 findings: 0 BLOCK, 2 WARN, 5 NOTE.

This review only read the code. No build, unit test or browser test was run.

## What was checked and found correct

- **AC-31 figures, by hand** (`lib/domain/career.test.ts`). Batting: 56 not out, 100, 0 out, 0 not out. Runs 156, balls 101, outs 2, average 78.00, strike rate 15600 / 101 = 154.5, 4s 16, 6s 6, one 50, one 100, one duck. Bowling: 24 + 24 + 30 + 7 = 85 balls = 14.1 overs, 72 runs, 11 wickets, average 6.55, economy 5.08, strike rate 7.7, two 3-wicket hauls, one 5-wicket haul. Fielding: 3, 1, 1. All agree with FR-43.
- **Fielder credit.** Caught and bowled goes to the bowler. A wicket without a fielder goes to nobody.
- **Leaders lists.** They behave as before. `high` and `best` can now hold a 0-run innings or a 0-wicket spell, but the list keys still ask for `high.r > 0` and `best.w > 0`. Any real score or wicket still ranks above a 0.
- **FIGURES_VERSION and keepFigures.** Version 3 is correct, because the figures have new fields. `loadCareer` does not use version 2 rows. `keepFigures({ playerId })` uses the same XI filter as `loadCareer`.
- **loadCareer.** A walk-over is not counted. The XI decides which matches count. A broken match stops the record.
- **`inside`.** The explanation agrees with `node_modules/dexie/dist/dexie.mjs`. Dexie marks a possible `await` only when `then` of a Dexie promise is read (`thenProp`). A wait on a native promise from our own `async` function does not do this.
- **Scope.** All changed source files are in `tasks.md`. Code without tests is about 230 changed lines, under the cap of 400.

## Findings

### [WARN] lib/db/pointsTable.ts:66 — Correctness (risk, not reproduced)
**Problem:** `await count(m, await inside(finishedMatch(m, saved[i])));` does not put `count` through `inside`. In `lib/db/leaders.ts:19` `count` is `async (m, { players }) => {...}`, so this is a plain wait on our own async function inside a transaction. The same is true for `const found = await loadTournament(...)` and `const broken = await countMatches(...)` at `lib/db/pointsTable.ts:80,83` and `lib/db/leaders.ts:16,19`. By the comment on `inside`, each of these can lose the mark.
**Concrete failure:** The tournament page runs the points table and the leaders together. If the mark is lost there, the next read is outside the transaction and the tab fails with "Transaction committed too early". `design.md` says 0 of 80 visits failed, so this is not proven.
**Fix:** Wrap these waits with `inside` (for `count`: `await inside(Promise.resolve(count(...)))`), or write in `design.md` why they are safe. `saveAction` in `matchStore.ts` has the same pattern. It is old code and out of scope.

### [WARN] lib/domain/career.test.ts:39-42 — Test quality
**Problem:** The limits test puts all values in one list and checks only the counts. A wrong window with the same count passes.
**Concrete failure:** `x.w >= 2 && x.w < 4` for "3 wickets" passes all tests: the limits list 2,3,4,5 gives 2, and the season list 3,3,5,0 gives 2. `x.r >= 49 && x.r < 99` for "50s" also passes: the limits list gives 2 (49, 50), and the season gives 1 (56). A player with 2 wickets would be shown with a 3-wicket haul.
**Fix:** Check each limit value alone (49, 50, 99, 100 and 2, 3, 4, 5).

### [NOTE] lib/db/career.test.ts:102 — Test quality
**Problem:** The "team they did not play for" case changes only `bat`.
**Concrete failure:** If `lib/db/career.ts` checked only `players.bat` and not `bowl` and `field`, the test would still pass.
**Suggestion:** Add one case that changes `bowl` or `field`. Also, lines 37 and 58 expect the text `'undefined ov undefined'`. The helper should show an empty part clearly.

### [NOTE] lib/domain/career.ts:10 — Accessibility
**Problem:** A number that cannot be worked out is only the sign "–".
**Concrete failure:** Some screen readers do not speak a single dash. The user hears "Average" and no value.
**Suggestion:** Give the dash a hidden text such as "not available".

### [NOTE] lib/domain/career.ts:33 — Naming
**Problem:** The labels are `'3 wickets'` and `'5 wickets'`.
**Concrete failure:** A bowler with one 5-wicket haul sees "3 wickets 0" and can think that the record is wrong. Also, `none: 'No match yet.'` at line 47 is never shown, because the page returns before that when there are 0 matches.
**Suggestion:** Use "3-wicket hauls" and "5-wicket hauls".

### [NOTE] components/players/Career.tsx:8,40 — Accessibility
**Problem:** The two loading texts have no `role="status"`, and the card is above the edit form (`app/player/page.tsx:52`).
**Concrete failure:** A screen reader user is not told when the record arrives. On a phone, the form moves down when the record loads, so a tap can go to the wrong place.
**Suggestion:** Add `role="status"` to the loading text. Think about putting the card after the form.

### [NOTE] components/players/Career.tsx:6 — Naming
**Problem:** The component name `Record` hides the TypeScript type `Record` in this file.
**Suggestion:** Rename to `CareerRecord`.

## Verdict Rationale

There is no BLOCK finding. The figures agree with FR-43, the leaders lists are not changed in behaviour, and a broken match gives no record. The two WARN items are a possible gap in the use of `inside` on the tournament page, and a limits test that accepts wrong limits.
