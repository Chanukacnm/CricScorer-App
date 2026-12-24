# Code Review Report: 002-match-scoring-v2

**Reviewed:** 2026-12-25
**Model:** Claude Sonnet 5.6
**Verdict:** CHANGES_REQUESTED

## Summary

6 findings: 1 BLOCK, 1 WARN, 4 NOTE.

Scope of review: `git diff origin/main...HEAD -- lib`. `npx vitest run lib/domain/engine.test.ts` passed (32 tests). The full suite, build and server were not run. The findings come from reading the code.

## Findings

### [BLOCK] lib/domain/engine.ts:93-96 - Correctness (AC-88)
```ts
const i = pos(inn.bat, e.payload.player);
if (inn.ev.some((b) => b.w?.who === i)) fail(`player ${e.payload.player} is already out`);
inn[e.payload.end === 'striker' ? 'st' : 'ns'] = i;
```
**Problem:** `batter_in` only refuses a batter who is out. It accepts two other wrong states and returns figures. AC-88 says a player in the wrong state must throw.

- Failing input 1: `batter_in a1 striker`, `batter_in a1 non_striker`. Result: `st = 0, ns = 0`, no error. Then add `bowler_change b1`. `playBall` accepts the next ball and returns `striker: a1, nonStriker: a1`. After that ball is stored, the replay throws "the striker and the non-striker are the same player", so the match does not open.
- Failing input 2: `a1 striker`, `a2 non_striker`, `b1`, one dot ball, then `batter_in a3 striker`. a1 is removed with no wicket. The scorecard shows a1 "not out" with 1 ball, and `bringIn` then refuses a1 ("has already batted").

The actions cannot make these events. Stored or synced data can.

**Fix:** Fail when the target end is not empty, or when the player is at the other end. M1 data stays readable: the old screen fills only an empty end (`components/scoring/Pad.tsx:36`) and shows Swap strike only when both ends are filled. Add one test for each case.

### [WARN] lib/domain/actions.test.ts:129 - Test quality (AC-63)
```ts
same(viaStorage(m, cfg), m, `seed ${seed}, stored`);
```
**Problem:** The test name says "after every tap and again from the events M1 would store". The stored-events path runs only once, on the final state of each random match. "After every tap" compares only events made by the new actions. A half-played M1 log (waiting for a batter or a bowler, a swap before the next ball, the innings break) is checked only once, by the sample match.

Example that would pass the random test: a change in replay that goes wrong only when the log ends with a `batter_in` or `bowler_change` with no ball after it.

**Fix:** Call `same(viaStorage(m, cfg), m, ...)` inside the loop, next to line `same(g.state, m, ...)`. Note that `viaStorage` sets `first: null`, so this also checks the batting-first logic in the middle of a match.

### [NOTE] lib/domain/actions.test.ts:66 - Test quality
**Problem:** `overs = 1 + rnd(5)`, so the bowler quota is always 1 in the random matches. The two engines are never compared with a quota of 2 or more. The only check for that is `expect(quota(g.state)).toBe(2)`; "quota done" with 2 overs is not tested.
**Suggestion:** `overs = 1 + rnd(12)`.

### [NOTE] lib/domain/actions.ts:22-24 - Correctness
**Problem:** `playBall(s, { runs: 4, extra: 'none', boundary: true, wicket: { type: 'bowled', playerOut: striker } })` is accepted. The batter gets 4 runs and is out bowled. The old pad always sends 0 runs unless it is a run out. The AC-91 list in change 008 covers dismissal and delivery type, but not runs.
**Suggestion:** Add "runs must be 0 for bowled, caught, caught and bowled, LBW and hit wicket" to 008. Check stumped on a wide separately.

### [NOTE] lib/domain/engine.ts:8 - Design adherence
```ts
import { other, ovs, pl, type Extra, type TeamKey } from './scoring';
```
**Problem:** Change 013 deletes `lib/domain/scoring.ts`, but its file list does not include `engine.ts`. AC-85 also says nothing may import the old engine from screens.
**Suggestion:** Add `lib/domain/engine.ts` (and `actions.test.ts`) to the 013 plan.

### [NOTE] lib/domain/engine.ts:152 - Design adherence
**Problem:** The engine has `calc` and `dismissal`, but no version of `chipLabel`, `desc`, `cardText`, `XN` or `extrasTotal` for the new types. `desc` in the old file prints `e.w.t.toLowerCase()`, which gives "OUT! run_out" for a new ball. The 006 file list has no file for these helpers. The typecheck will find this, so it is not silent.
**Suggestion:** Add these helpers to the 006 plan.

## Checked with no finding

- Strike change, end of over, all out, target, result text and margin match the old engine.
- `replay` and `calc` use the same rules for total, legal balls and wickets.
- `undoEvents` gives the same crease as the old `undo`, including across the innings break.
- The new check "ball batters equal crease batters" fits logs made by `planEvents` from the old screen.
- No dead code or unneeded abstraction found.

## Verdict Rationale

The scoring rules agree with the old engine for the cases that the actions and M1 data can produce. One security acceptance criterion of this change (AC-88) is not met: replay accepts a batter at both ends, or a new batter on top of a batter who is not out, and returns figures. The fix is small and does not affect stored M1 matches.

## Resolution (dispatcher, 2026-12-25)

- BLOCK: fixed in 14ff9b7. The suggested strict rule was tested and not used, because it stops stored version 1 matches ("new batter, then swap") from opening.
- WARN and quota NOTE: fixed in 14ff9b7 and 6a9b94c.
- Other notes: added to the plans of 006, 008 and 013.
