# Code Review Report: 006-scorer-on-new-engine

**Reviewed:** 2026-12-26
**Model:** Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

5 findings: 0 BLOCK, 1 WARN, 4 NOTE. Reviewed by reading only: no tests, build or browser were run.

`lib/db/matchSaver.ts`, `lib/db/matchSaver.test.ts` and `lib/db/matchStore.ts` changed while the review was running. One serious problem seen in the first version (a silently wrong screen after a failed undo whose re-read also failed) is fixed in the current tree (`this.version = stored ? stored.version : -1;`, matchSaver.ts:48) and is not counted.

## Findings

### [WARN] lib/db/matchStore.test.ts:22 — Test quality
**Quoted:** `expect(was.m.inn.map((i) => [i.tot, i.wk, i.legal])).toEqual(` / `was.m.inn.map((_, k) => { const c = calc(was.m, k); return [c.tot, c.wk, c.legal]; }));`
**Problem:** Both sides come from the new engine (`was.m`). The test is named "opens a match saved by the old code with the same score", but it passes even if `loadMatch` gives a different score from the old code. Only the crease (line 24) is compared with `old`.
**Suggestion:** Use the old figures on the right side: `old.m.inn.map((_, k) => { const c = oldCalc(old.m, k); ... })`, with `calc` imported from `../domain/scoring`.

### [NOTE] components/scoring/Pad.tsx:138 — Design adherence (behaviour difference)
**Quoted:** `onClick={() => pad.show({ pick: true })}>Change bowler</button>`
**Problem:** M1 set the bowler to none and saved that (the stored `bowler_change` was undone). Now nothing is saved. Scenario: tap Change bowler, then reload before choosing. M1 shows the bowler list; the new screen shows "Score this ball" with the earlier bowler. A second tab also no longer follows to the list.
**Suggestion:** Accept and record it in the PR text. No stored score changes.

### [NOTE] components/scoring/Side.tsx:7 — Behaviour difference
**Quoted:** `const bw = inn.bw ?? (c.cur.b.length ? c.cur.bw : c.overs.at(-1)?.bw ?? null);`
**Problem:** While the Change bowler list is open, `inn.bw` is still set, so the side panel shows the bowler being replaced. M1 showed the previous over's bowler, or none in the first over.

### [NOTE] components/scoring/Scorer.tsx:77 — Behaviour difference
**Quoted:** `if (!next) return;`
**Problem:** Before the first ball of the match, tap Wide and then press `u`. M1 cleared the Wide choice. Now there is nothing to undo, so it stays chosen and the next run tap is scored as a wide. The screen still says "Wide selected".
**Suggestion:** In `undo`, or in this early return, call `show(NO_DRAFT)`.

### [NOTE] lib/domain/actions.ts:45 — Scope
**Quoted:** `export function openers(s: State): EventDraft[] {`
**Problem:** `lib/domain/actions.ts` (and its test, and `e2e/__fixtures__/m1-match.json`) is not in any `Files:` list in tasks.md. The change is needed.
**Suggestion:** Add the files to T36.

## Checked with no finding

- Fast double taps: each tap builds on `cur.current`, new rows continue the `seq`, and `MatchSaver` saves them in order with the returned version.
- Undo across the innings break: the ball, both openers and a chosen bowler are removed together, for new data and for M1 data.
- Two tabs: the version number is counted as before; a stale save or undo writes nothing.
- Failed saves: one transaction; queued actions are dropped; the screen is replaced by the stored match.
- 700 events: each tap replays the match a few times and makes about a dozen `calc` passes at most, all linear. I see no reason to miss 100 ms. This was not measured on screen.
- Scorecard text, ball chips, ball-by-ball words, wicket types, bowler quota and "bowled last" match M1. The removed "sample match" label never showed for a stored match.

## Verdict Rationale

I found no path that saves a wrong score or loses a ball in the current tree. The one WARN is a test that cannot fail for the thing it names. The NOTEs are small screen differences from M1 and a task file list.
