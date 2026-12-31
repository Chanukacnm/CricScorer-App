# Security Report: 009-retire-and-penalty

**Reviewed:** 2026-12-31
**Model:** claude-sonnet-5-6
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** scores, wickets, the target, the match result, the net run rate, and the stored events of a match.
- **Entry points:** the More menu, the End innings button, the `Change` given to `saveAction`, and stored events that are replayed when a match opens. Later, events from sync (change 005).
- **Trust boundaries:** scorer input into stored events; stored events into the replay. There is no server and no login yet, so "hostile event" today means code that already runs in this browser origin. With change 005 it can also mean another device or a co-admin.

## Summary

2 findings: 0 BLOCK, 1 WARN, 1 NOTE.

No preset or review-pack rules were given to this review. Findings are checked against the security requirements. Nothing was run (no tests, no build).

## Findings

### [WARN] lib/db/matchStore.ts:52 — Errors: a match can now end with no ball, and then it cannot be saved
**Code:** `if (!first) throw new MatchDataError(s.cfg.id, null, 'is finished but has no ball');`

Before this change, only a ball could end a match. Now a retirement, penalty runs or End innings can end it too. `saveAction` calls `figuresOf` when there is a result (lib/db/matchStore.ts:171). With no `ball` event, it throws and the whole save is rolled back.

**Attack:** A scorer starts a match with 2 players in each side. In the first innings, one batter retires out, so the innings ends. In the second innings, the scorer gives 5 penalty runs to the batting side. The replay gives a result, but the save fails with "is finished but has no ball". The match cannot be finished. A synced event list of this kind also has a result but no ball. This review did not check what the points table and stats do with it.

No wrong data is stored, and the error is shown on the screen. It needs an unusual match, so it does not block.

**Fix:** Let `figuresOf` accept a match with no ball. For `at`, use the time of the first live event in that case only. Add one test: a match that ends with no ball is saved, and Undo opens it again.

### [NOTE] lib/domain/engine.ts:154 — SR-7: the replay trusts the schema for `mode`, `side` and `runs`
**Code:** `if (mode === 'out') inn.wk++; else inn.away.push(who);`

The schema allows only `hurt` or `out`, `batting` or `bowling`, and exactly 5 runs (lib/domain/schemas.ts:203-204). `saveAction` checks this before it writes (lib/db/matchStore.ts:150). The replay does not check it again, and `loadMatch` does not check stored rows with the schema. A `mode` with another value counts as retired hurt in the replay (lib/domain/engine.ts:154), but as a wicket in `calc` (lib/domain/engine.ts:253-255). Any `side` that is not `batting` goes to the bowling side (lib/domain/engine.ts:160-162). Any `runs` value is added as it is.

**Attack:** A row that skips the schema (written straight into IndexedDB today, or pulled by sync later) gives a wrong total, wicket count or result, and no error is shown.

**Fix:** In change 005, check every pulled event with `matchEventSchema` before it is stored, and refuse the batch when one event fails. Add this as a requirement of change 005.

## Checked, no finding

- **No endless loop.** The replay goes through the event list once. `endIfDone` calls itself only for waiting penalty runs (lib/domain/engine.ts:228-230). The next innings is then the second one, so it either gives a result or returns. `calc` uses only loops over stored lists.
- **Many marks only make it slow.** `calc` reads all marks once for each ball (lib/domain/engine.ts:247-261), and there is no limit on penalty events in one match. A very large synced list (many thousands) could freeze the screen. The schema of one event cannot stop this. Change 005 can set a limit for one match.
- **No event after the result.** A penalty or retirement cannot change a finished match (lib/domain/engine.ts:119). An event for a wrong innings is refused (line 120).
- **Retirement of a wrong player is refused.** The player must be in the batting XI and at the crease (lib/domain/engine.ts:150-151). A second retirement of the same player fails. A retired out batter cannot come back (lines 88 and 130).
- **Early End innings is refused.** An end must be empty, at least one batter must be retired hurt, and every other player must be in, hurt or out (lib/domain/engine.ts:91-92, 167). So a hostile `innings_end` cannot close an innings to change the net run rate while another batter can come in.
- **Penalty runs keep the totals equal.** Runs for a side that has batted are added to the first innings (lib/domain/engine.ts:162), so the target goes up and no result is given by mistake. `inn.tot` and `calc().tot` get the same runs.
- **No divide by zero.** An innings with 0 balls is safe for the net run rate (lib/domain/standings.ts:57).
- **A refused save writes nothing.** The replay runs inside the write transaction (lib/db/matchStore.ts:161). Rows with a used id are refused (lines 154-156), so the WARN of change 008 is closed. Tests: lib/db/matchStore.test.ts:110-117 and 189-195.
- **Undo** treats `retire`, `penalty` and `innings_end` as actions (lib/domain/actions.ts:106-112).
- **Names are shown as text.** No `dangerouslySetInnerHTML` in MatchMenu, Pad, Scorer, Board, Side, Scorecard or OversView.

## Requirements

- **009:** no new requirement. See `security-requirements.md`.
- **SR-7 (schema at save):** met for this change. `retire`, `penalty` and `innings_end` are strict objects (lib/domain/schemas.ts:203-214). The sync part is for change 005.
- **SR-16 (text as plain text):** met in the seven components listed above.
- **Wrong player (named as SR-21 in the 009 file):** the replay refuses it (lib/domain/engine.ts:151). The text of SR-21 is not in the two requirement files that were read.

## Not covered

- Only the files named for this change were read. The rest of the repository was not searched.
- The code that reads finished matches for the points table and stats was not read.
- Dependencies were not checked (the design says none were added). No key-shaped string was seen in the files that were read.

## Verdict Rationale

Hostile events with a correct form cannot get past the new replay rules, and nothing can loop. A save that is refused writes nothing. One new weakness is that a match that ends with no ball cannot be saved. It fails with a clear error and stores nothing wrong. The note about the schema matters when sync is built. Neither one blocks.
