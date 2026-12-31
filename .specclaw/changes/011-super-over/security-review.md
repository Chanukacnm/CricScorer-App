# Security Report: 011-super-over

**Reviewed:** 2026-12-31
**Model:** claude-sonnet-5-6
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** the winner of the match, points and net run rate, the team that goes through in a knockout, the locks of a finished knockout or group match, and the stored events of a match.
- **Entry points:** "Play super over", the batter and bowler choice in a super over, retire and penalty runs in a super over, Undo, the `Change` given to `saveAction`, and stored events and match rows that are read again. Later, events and match rows from sync (change 005).
- **Trust boundaries:** scorer input into stored events; stored events into the replay; stored match rows into the tables and the bracket. There is no server and no login yet, so a "hostile row" today means code that already runs in this browser origin. With change 005 it can also mean another device or a co-admin.

## Summary

2 findings: 0 BLOCK, 1 WARN, 1 NOTE.

No preset or review-pack rules were given to this review. Findings are checked against the security requirements. Nothing was run (no tests, no build).

## Findings

### [WARN] lib/domain/engine.ts:172 — SR-27, SR-7: the replay trusts the word "tie", also from a stored `result_override`
**Code:** `if (s.result?.kind !== 'tie') fail('a super over can start only after a tie');`
**Code (line 249):** `s.result = { ...e.payload };`

The check looks only at the kind of the result. It does not check that two finished innings gave that result. The schema allows only `no_result` and `abandoned` in a `result_override` (lib/domain/schemas.ts:219-222), and `saveAction` checks the schema. The replay does not. This is the open WARN of change 010. The super over now makes its effect bigger.

**Attack:** A row that does not pass the schema (written straight into IndexedDB today, or pulled by sync later) stores a `result_override` with `kind: 'tie'` before the chase is over, and then a `super_over_start`.
- In the 2nd innings, one over then decides a match that was not finished. With a match row that says the same, the points table counts the winner. The net run rate uses the unfinished 2nd innings.
- In the 1st innings, the super over takes the place of the 2nd innings. The knockout moves the "winner" on. The points table shows the match as broken, because there is only one main innings.

It needs a second condition (a way to write a row without the schema), so it does not block.

**Fix:** Let a super over start only when the number of innings is even and the last pair is closed, for example `if (s.result?.kind !== 'tie' || !s.inn[s.inn.length - 1].closed || s.inn.length % 2) fail(...)`. Also do the fix of change 010: check every pulled event with `matchEventSchema` and replay the whole match before anything is stored.

### [NOTE] lib/domain/schemas.ts:178 — SR-7: there is no limit on the number of super overs or events of a match
**Code:** `innings: z.int().min(1),`
**Code (lib/domain/engine.ts:193):** `if (inn.so && i !== inn[from] && !mayBat(inn, i)) fail(...)`

FR-13 allows any number of super overs, so the rules give no limit. A tied super over needs about 11 events. `mayBat` reads all balls and marks of the innings for each `batter_in` in a super over.

**Attack:** A pulled batch with thousands of tied super overs makes a very long Scorecard tab and Overs tab. A batch with many wides and many batter moves in one super over innings makes each replay slow (the time grows with the square of the size). A person with the screen cannot make such numbers.

**Fix:** In change 005, limit the events of one match (and so the super overs) when a batch is pulled.

## Checked, no finding

- **Only after a tie, in the normal path.** A tie comes only from `winOrTie`, which runs only for the second innings of a pair (engine.ts:306). The start must name the next innings (engine.ts:173). A second start, a start after a win and a start after a stopped match are refused.
- **Innings 3 and later.** Each event must be for the open innings (engine.ts:180). After a tie with no start, each other event is refused (engine.ts:179).
- **3 batters.** Only `batter_in` puts a player at the crease. Balls and retirements must use the players at the crease. The old "move a batter" path cannot add a fourth player: the moved batter must come back before any other event.
- **1 bowler.** After the first ball, another bowler is refused (engine.ts:203), and each ball must be by that bowler (engine.ts:267).
- **Playing XI.** Batter, bowler, retirement, ball and fielder all go through `pos` (engine.ts:182-185).
- **Right winner.** The target of a super over is from its own first innings. A revised target of the match is not used (engine.ts:85). Penalty runs stay inside the same super over (engine.ts:223-229).
- **A super over cannot be stopped or reduced** (engine.ts:125, 248).
- **Points, net run rate, leaders, career.** The winner of the super over is the winner. The other figures use the main innings only (standings.ts:22, leaders.ts:19). The stored winner is compared with the replay (pointsTable.ts:29).
- **Locks.** A save with a `super_over_start` always updates the match, also when the same save finishes the super over (matchStore.ts:169). For a finished match it calls `assertCanChange` (line 170). So a super over is refused when the next knockout match has started, or when the knockout was made from the groups. A refused save writes nothing.
- **While a super over is open,** the match is `live` with no result. The points table does not count it, and the next knockout match cannot start (knockout.ts:57-58). `chooseWinner` refuses the match. A `through` choice from before is removed. The design says an unfinished super over "leaves the match tied". In the data it does not: the scorer must use Undo to get the tie back.
- **Undo** before the first ball of a super over removes one choice, then the start (actions.ts:136-139).
- **Bad stored events break loud.** A wrong `super_over_start` gives a `MatchDataError`. It does not give a wrong score.
- **Normal speed.** 6 balls and 1 over add only a little work to each replay.
- **Text.** Team names and result texts are shown through React. The e2e test uses `<img src=x onerror=alert(1)>` as a team name. No `dangerouslySetInnerHTML` was seen in the files that were read.

## Requirements

- **SR-27:** met. Part by part:
  - "A super over start is refused unless the match, or the last super over, is tied": met (engine.ts:172, actions.ts:122). Tests: engine.test.ts "is offered after a tie only" (also after a won super over) and the case "a super over without a tie".
  - "events for innings 3 or later are refused without that start": met (engine.ts:179-180). Test: the case "innings 3 without its start".
  - "each side is held to 3 batters and 1 bowler": met (engine.ts:193, 203). Test: "has 3 batters and 1 bowler for each side", for the action and for stored events.
  - "from its playing XI": met (engine.ts:182-185). The tests of the XI use innings 1. The code is the same for all innings.
  - "proven by unit tests": met. Two more tests would make the proof stronger: a stored innings 3 ball after a tie with no start, and a stored player from outside the XI in innings 3.
  - The WARN above is about rows that do not pass the schema.
- **SR-7 (schema and replay at save):** met for this change. `super_over_start` is a strict event with an empty payload (schemas.ts:218), and the replay checks its place. The sync part is for change 005 (see the findings).
- **SR-16 (text as plain text):** met in the components listed in this review.

## Not covered

- Only the files named for this change were read. The rest of the repository was not searched, so the `dangerouslySetInnerHTML` check (AC-58) covers only these files.
- The code that makes the knockout from the groups was not read. This review did not check that it refuses while a group super over is open.
- `actions.test.ts`, `matchStore.test.ts`, `pointsTable.test.ts`, `knockout.test.ts` and `career.test.ts` were not read. So the tests of the locks and of AC-150 are not confirmed here.
- For change 005: saved figures are renewed only when the match row changes (pointsTable.ts:23). Pulled events must also renew them. Pulled match rows must agree with their events (see the NOTE of change 010).
- Dependencies were not checked (the design says none were added). No key-shaped string was seen in the files that were read.

## Verdict Rationale

A scorer cannot use the super over to break the rules: a start without a tie, an innings 3 event without the start, a fourth batter and a second bowler are refused, and the locks of knockout and group matches hold. SR-27 is met. The one weakness is for rows that do not pass the schema, which the replay accepts. There is no way to send such a row from outside today, so it does not block. Change 005 must close it.
