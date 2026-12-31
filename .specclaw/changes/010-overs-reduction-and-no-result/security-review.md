# Security Report: 010-overs-reduction-and-no-result

**Reviewed:** 2026-12-31
**Model:** claude-sonnet-5-6
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** the overs of an innings, the revised target, the match result and winner, points and net run rate, the team that goes through in a knockout, and the stored events of a match.
- **Entry points:** Reduce overs (new overs and typed target), End match without a result (typed reason), "Who goes through", the `Change` given to `saveAction`, and stored events and match rows that are read again. Later, events and match rows from sync (change 005).
- **Trust boundaries:** scorer input into stored events; stored events into the replay; stored match rows into the tables and the bracket. There is no server and no login yet, so a "hostile row" today means code that already runs in this browser origin. With change 005 it can also mean another device or a co-admin.

## Summary

2 findings: 0 BLOCK, 1 WARN, 1 NOTE.

No preset or review-pack rules were given to this review. Findings are checked against the security requirements. Nothing was run (no tests, no build).

## Findings

### [WARN] lib/domain/engine.ts:206 — SR-7, SR-26: the replay trusts a stored `result_override` and `revisedTarget`
**Code:** `s.result = { ...e.payload };`
**Code (line 201):** `if (revisedTarget !== undefined) s.revised = revisedTarget;`

The rules for these two values are only in the schema (lib/domain/schemas.ts:208-222). `saveAction` checks the schema before it writes (lib/db/matchStore.ts:150). `loadMatch`, the points table, the leaders and the career do not check stored events with the schema again. `reduceBlocked` checks the innings and the overs, but not the value of the target.

**Attack:** A row that does not pass the schema (written straight into IndexedDB today, or pulled by sync later) can do this, with no error:
- A `result_override` with `kind: 'win'` and a `winner` names a winner. In the 2nd innings, with a match row that says the same, the points table counts the win.
- A `reduce` with `revisedTarget: 0` ends the match at once, and the side that bats second wins with no runs.
- A `revisedTarget` stored as text gives a wrong target after penalty runs, because the runs are joined to the text.
- A `result_override` whose `text` is not text can stop the match screen from showing.

It needs a second condition (a way to write a row without the schema), so it does not block.

**Fix:** In change 005, check every pulled event with `matchEventSchema`, and then replay the whole match, before anything is stored. Refuse the whole batch when one of the two fails. Both are needed: the schema cannot check "less overs than now" or "the innings that is open". If the replay should be safe alone, let it also refuse a result kind that is not in `STOP_KINDS`, and a target that is not a whole number from 1 to `MAX_TARGET`.

### [NOTE] lib/domain/bracket.ts:19 — Integrity: the bracket takes the result from the match row
**Code:** `export const goesThrough = (r: MatchResult | null) => (!r ? null : 'winner' in r ? r.winner : (r.through ?? null));`

The bracket does not compare `match.result` or `through` with the events of the match. It only checks that the team that goes through played the match (lib/domain/bracket.ts:43). The points table does compare the result with the events (lib/db/pointsTable.ts:29).

**Attack:** A pulled match row with a `winner` or `through` that the events do not support moves that team to the next round.

**Fix:** In change 005, accept a pulled match row only when its status and result agree with its events, and let only a person who may score the match set `through`.

## Checked, no finding

- **A reduction cannot raise or keep the overs.** The new overs must be a whole number from 1 to one less than now, and not less than the overs started (lib/domain/engine.ts:102-108). The action and the replay use this same check. So there are at most 49 reductions in one innings.
- **Only the open innings, and only 1 or 2.** Both the event and its payload must name the open innings (engine.ts:104, 144).
- **No target in the 1st innings** (engine.ts:107). So the 2nd innings exists each time the net run rate reads it (lib/domain/standings.ts:24).
- **Typed values.** An empty field, "7.5" or letters are refused with a message (components/scoring/OversMenu.tsx:7, lib/domain/actions.ts:105). The schema allows a target from 1 to 999 only.
- **A stopped match stays stopped.** Every later event is refused (engine.ts:143). The actions refuse too (actions.ts:13-16). Only Undo opens it.
- **Points and net run rate.** A stopped match adds no runs or balls to the net run rate (standings.ts:50). A stored `winner` on a `no_result` row that the events do not give makes the table show the match as broken, not as a win (pointsTable.ts:16-17, 29).
- **Old saved figures are not used.** `FIGURES_VERSION` is 5, so figures from before this change are made again (lib/db/matchStore.ts:44).
- **A match with no ball can be saved.** `figuresOf` now takes the first live event (matchStore.ts:51). This closes the WARN of change 009.
- **Knockout.** `chooseWinner` takes only one of the two teams, and refuses when the next match has started (lib/db/knockout.ts:98-99, 46-51). Undo of a stopped match has the same lock (matchStore.ts:169).
- **A refused save writes nothing.** The replay runs inside the write transaction.
- **The reason is plain text.** It is shown through React in the pad, the board, the scorecard, the match card and the bracket. The e2e test uses `<img src=x onerror=alert(1)>` as a reason. No `dangerouslySetInnerHTML` was seen in the files that were read.

## Requirements

- **SR-25:** met. The schema limits overs to 1..50 and the target to 1..999, with no other keys (lib/domain/schemas.ts:208-212). `saveAction` checks the schema and then replays, and the replay calls `reduceBlocked` (engine.ts:197-199). Tests: lib/domain/engine.test.ts "fewer overs" (lines 302-304, 321, 327-328), "stored events" (cases "more overs" and "a reduction of another innings"), and lib/domain/schemas.test.ts "a target over 999". The tests of the lower limit and of a target in the 1st innings go through the action, which uses the same check as the replay.
- **SR-26:** met. A `winner` or a walk-over in this event is refused (schemas.ts:219-222; schemas.test.ts "a stopped match with a winner" and "a walk-over as an event"). No event is accepted after it (engine.ts:143; engine.test.ts "a stopped match", "a ball after the match was stopped", "a second stop").
- **SR-7 (schema at save):** met for this change. The reason is 1 to 140 characters and the payloads are strict objects. The sync part is for change 005 (see the WARN).
- **SR-16 (text as plain text):** met in the components listed above.

## Not covered

- Only the files named for this change were read, and also `repo.ts`, `tournaments.ts`, `career.ts` (domain) and `Scorer.tsx`. The rest of the repository was not searched.
- `appendEvent` in lib/db/repo.ts stores an event after the schema check only, with no replay. This review could not search for code that calls it. Sync must not use it without a replay.
- Dependencies were not checked (the design says none were added). No key-shaped string was seen in the files that were read.

## Verdict Rationale

A scorer cannot use the two new actions to break the rules: a wrong reduction and a winner on a stopped match are refused at save, and SR-25 and SR-26 are met. No save path of the screen gives a wrong result. The one weakness is for rows that do not pass the schema. The replay accepts them and can give a wrong winner with no error. There is no way to send such a row from outside today, so it does not block. Change 005 must close it.
