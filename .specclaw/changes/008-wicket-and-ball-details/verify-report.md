# Verify report: 008-wicket-and-ball-details

**Date:** 2026-12-31
**Commit:** 2b546cc
**Verified by:** an agent that did not write the change

**Verdict:** PASS

The code was read. The full test run was started by the main session on this commit. I read its result and logs.

## Run result

| Step | Result |
|------|--------|
| `npm test` | exit 0, 412 of 412 tests passed (23 files) |
| `npm run build` | passed |
| `npm run check` | exit 0: typecheck, bundle, secrets (400 files) and raw HTML (101 files) all OK |
| Playwright, 375 px (`mobile`) | exit 0, 74 passed |
| Playwright, 1280 px (`desktop`) | exit 0, 74 passed |

The 3 tests of `e2e/ball-details.spec.ts` ran and passed at both sizes. The logs show no flaky or skipped test.

## Acceptance criteria

Short names of the browser tests in `e2e/ball-details.spec.ts`:
- **E1** (line 17): "free hit, a 4 that was run and a note, with the network off"
- **E2** (line 82): "the switch and the note wait for the next ball, and Undo clears them"
- **E3** (line 108): "a note stops at 140 characters, and spaces alone are not stored"

| AC | Result | Code | Test that asserts it |
|----|--------|------|----------------------|
| AC-16 (all run) | Pass | `components/scoring/Scorer.tsx:103-104`, `lib/domain/engine.ts:206-207`, `:264` | `engine.test.ts:128` "a 4 or 6 without the boundary flag adds runs but no four or six" (runs 14, fours 1, sixes 0, text "4 runs" and "6 runs"). E1 (feed "4 runs", batter has 8 runs and 1 four) |
| AC-17 (free hit) | Pass | `engine.ts:143`, `:162`; `actions.ts:20-22`, `:28`; `Pad.tsx:79`; `Side.tsx:60`; `WicketPanel.tsx:11` | `engine.test.ts:134` "a free hit follows a no ball, and stays until a legal ball". `actions.test.ts:257` "allows only a run out on a free hit". E1 (pad line, "free hit, wide" in the feed, only "Run out" offered) |
| AC-75 (note) | Pass, small test gap | `NoteField.tsx:9`, `Scorer.tsx:99-100`, `schemas.ts:198`, `Side.tsx:64`, `OversView.tsx:38` | `matchStore.test.ts:167` (141 refused with nothing written, 140 saved and read again). E3 (input stops at 140). E1 (feed, note with a wicket, Overs tab) |
| AC-40 (offline) | Pass | static page and IndexedDB only | E1 sets the network off before it scores, then also reloads and opens the Overs tab |
| AC-41 (test, typecheck, build, e2e) | Pass | - | the run above |
| AC-42 (023 live first) | Stated by the main session, not checked by me | - | none |
| AC-58 (HTML as text) | Pass | `Side.tsx:64`, `OversView.tsx:38` (plain JSX text) | E1 (the `<img ...>` note is shown as text, no `img` in `main`). `check-html` OK |
| AC-62 (no dependency, no keys) | Pass | `git diff main...HEAD -- package.json package-lock.json` is empty | `check-secrets` OK. My search of `.specclaw/changes/` found only the names of key patterns in the reports of change 001, no key |
| AC-91 (free hit, at action and at save) | Pass | `actions.ts:49`; `lib/db/matchStore.ts:154-156`, `:162-166` | `actions.test.ts:280` "is checked by playBall". `matchStore.test.ts:140` (refused in the same save as the no ball and after a wide, rows unchanged, run out accepted). `engine.test.ts:157` "bowled on a free hit" still opens, score 1/1 |

## Edge cases

| Edge case | Result | Proof |
|-----------|--------|-------|
| Wide or no ball on a free hit keeps it; on the wide only run out | Pass | `engine.ts:162`; `engine.test.ts:134`; `matchStore.test.ts:140`; E1 |
| Undo of the no ball removes the free hit | Pass | replay; `engine.test.ts:134` (after Undo, `free` is false) |
| Undo of the free hit ball brings it back | Pass | E1 (lines 67-74, also after reload) |
| Switch not available for wide, bye, leg bye | Pass | `Pad.tsx:75`, `:101`; E1 (Bye), E2 (Wide, Leg bye) |
| Switch and note only for the next ball; Undo clears them | Pass | `Scorer.tsx:82-83`; E1, E2 |
| Swap strike and Change bowler keep them | Pass | E2 |
| A note of only spaces is not stored | Pass | `Scorer.tsx:99-100`; E3 (no note line in the feed) |
| Old match with another wicket on a free hit opens with the same score | Pass | replay does not call `refuseWicket`; `engine.test.ts:157` |
| Free hits in every match, no setting | Pass | no setting in the code; no test is needed |

## Old stored matches

They still open. The stored form of a ball did not change. Replay has no new refusal. The new save check runs only on new balls (`matchStore.ts:162`). `matchStore.test.ts:177` opens, scores and undoes a match with an older wicket that is refused now. The old data tests are part of the 412 that passed.

## Findings of the two reviews

| Finding | State | Proof |
|---------|-------|-------|
| Code WARN: old notes could not be read | Fixed | `OversView.tsx:38`; E1 |
| Code WARN: edge cases without a test | Fixed | E2; `engine.test.ts:143-147` |
| Code NOTE: all-run 4 still bold | Fixed | `Side.tsx:61`. No test asserts the bold class |
| Code NOTE: free hit line not read by a screen reader | Fixed | `Pad.tsx:79` `role="status"`. No test asserts the role |
| Code NOTE: note lost on a failed save | Left, stated in `design.md` | - |
| Security WARN: a repeated id passes the free hit check | Fixed | `matchStore.ts:154-156`; `matchStore.test.ts:159` |
| Security "not covered": is `syncLegacyMatch` still used by a screen? | No | a search of `app`, `components`, `lib` and `e2e` finds it only in `legacy.ts` and `legacy.test.ts` |

## Git state

`git status` was clean before and after the run, so there was no unexpected source change. This report is the only new file.

## Open points (none blocks)

1. No test reads a saved note of a **wicket** again after a reload. It uses the same `pad.ball` path as runs.
2. No test shows a note of the **first innings** on the Overs tab. The code draws every innings (`OversView.tsx`).
3. `security-report.md` and `security-review.md` in this folder are the same text. One can be removed.
4. `status.md` is not up to date (Build and Verify show "-"), and the boxes in `spec.md` are not ticked.
