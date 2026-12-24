# Security Report: 002-match-scoring-v2

**Reviewed:** 2026-12-25
**Model:** Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

No preset or review-pack Security rules block was given to this review. It uses the threat model, the STRIDE questions and the specclaw checks, against SR-21, SR-7 and SR-17. Tests were read, not run.

## Threat Model

- **Assets:** integrity of scores and results on the device; being able to open a stored match.
- **Entry points:** stored match events given to `replay()`; action arguments given to the functions in `actions.ts` (no screen calls them yet).
- **Trust boundaries:** stored IndexedDB rows into the engine. No network, no new dependency, no HTML output.

## Summary

3 findings: 0 BLOCK, 2 WARN, 1 NOTE

## Findings

### [WARN] lib/domain/engine.ts:95-96 — Input (SR-21): a batter already at the crease can be brought in again
**Code:** `if (inn.ev.some((b) => b.w?.who === i)) fail(`player ${e.payload.player} is already out`);` then `inn[e.payload.end === 'striker' ? 'st' : 'ns'] = i;`
**Attack:** A bad stored or (later) synced event list has `batter_in a1 striker` then `batter_in a1 non_striker`. `replay()` accepts it and returns figures with one player at both ends. The error comes only if a ball follows. A `batter_in` onto a filled end also replaces a not-out batter with no error.
**Fix:** Fail when the player is at the other end, or when the target end is filled, and add a unit test for each. First check that M1 data cannot contain these: `planEvents` in `lib/db/legacy.ts:205-210` handles only a full swap, so a swap with one end empty would be stored as a `batter_in` that puts the same player at both ends for a moment. A strict check must not stop such a match from opening (AC-64). The old screen code was not read.

### [WARN] lib/domain/actions.ts:26 — Input (SR-21): `playBall` returns a ball that `replay()` refuses
**Code:** `return [{ innings: s.inn.length, kind: 'ball', payload: { ...b, striker, nonStriker, bowler: s.cfg.teams[inn.bowl].xi[inn.bw].id } }];`
**Attack:** A screen passes a `wicket.fielder` who is not in the bowling XI. `playBall` does not check it, and the schema accepts any uuid, so the event can be saved. After that `replay()` throws at `engine.ts:127` and the match does not open until that event is undone.
**Fix:** In `playBall`, refuse a fielder who is not in `s.cfg.teams[inn.bowl].xi`, and add a unit test.

### [NOTE] lib/domain/engine.ts:117-119 — Input (NFR-4): replay trusts the shape of stored payloads
**Code:** `r: p.runs, x: p.extra === 'none' ? null : p.extra, boundary: p.boundary, w: null,`
**Attack:** A row that is damaged, or written by a path that skips `lib/db/repo.ts`, has no `runs`: the total becomes `NaN` instead of a named error. In the same way an unknown `end` value is read as non-striker (`engine.ts:96`). No such write path exists now.
**Fix:** Keep every write going through `repo.ts` (sync must validate with `matchEventSchema` before it stores a row), or parse events with that schema when they are loaded and throw `MatchDataError`.

## Requirements

- **SR-21: not met (partly).** Met and tested: player outside the XI (batter, other side, bowler, fielder), bringing in a batter who is out, innings not open, ball after the innings ended, ball after the match ended (`engine.ts:84-90`, `95`, `121-127`; `engine.test.ts:150-178`). The after-match and other-match tests check the message only, not `matchId` and `seq`. Not met: bringing in a batter who is already at the crease does not throw (first finding). Retirement has no rule yet, so a `retire` event throws "no rule" (`engine.ts:108-109`); no test uses a `retire` event.
- **SR-7: met for this change.** No schema change is in the listed files. `EventDraft` (`types.ts:33-35`) takes its payload types from `matchEventSchema`, `appendEvent` validates each row (`repo.ts:232`), and test drafts are parsed with the same schema (`__tests__/kit.ts:24`). The sync endpoint does not exist yet.
- **SR-17: met for this change.** Stored writes are still validated by `repo.ts`. `legacyEvents` (`legacy.ts:226`) only builds events and stores nothing; the legacy value schema is used as before.

## Verdict Rationale

No finding lets another person read or change data, run code or take over an account: the change is pure functions over data on the user's own device, and no screen uses them yet. SR-21 has one gap and `playBall` can produce an event that stops a match from opening. Both are WARN, because no blocker rule from a review pack applies. Fix both before a screen uses the engine.
