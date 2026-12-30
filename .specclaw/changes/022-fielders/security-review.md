# Security Review: 022-fielders

**Reviewed:** 2026-12-30
**Model:** Claude Sonnet 5.6 (claude-sonnet-5-6)
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** wickets, and the figures of bowlers and fielders. Matches already stored on the device.
- **Entry points:** the wicket panel, and the events given to `saveAction`.
- **Trust boundaries:** scorer input goes into stored events. There is no server yet.

## Summary

3 findings: 0 BLOCK, 1 WARN, 2 NOTE.

All the refusals in SR-24 work at save, as far as the code shows. One clause (old balls still replay) has no test.

This review is a code read. I did not run the unit tests, typecheck, build or e2e.

## SR-24, clause by clause

`saveAction` checks each new ball with `refuseWicket` before any write (`lib/db/matchStore.ts:146`). It then replays all events (`lib/db/matchStore.ts:152`) in the same transaction, so a failed replay also writes nothing.

| Clause | Refused at save by | Test at save | Other unit test |
|---|---|---|---|
| Fielder outside the bowling XI | replay, `lib/domain/engine.ts:147` | `matchStore.test.ts:133` | `actions.test.ts:233`, `engine.test.ts:176` |
| Fielder is the bowler, caught or stumped | `actions.ts:32` | `matchStore.test.ts:132` (caught) | `actions.test.ts:267` (both) |
| Fielder on a dismissal that has none | `actions.ts:31` | `matchStore.test.ts:131` | `actions.test.ts:265-266` |
| Player out not at the crease | `actions.ts:29`, then `engine.ts:146` | `matchStore.test.ts:134` | `engine.test.ts:175` |
| Non-striker out, not a run out | `actions.ts:29` | `matchStore.test.ts:129` | `actions.test.ts:259` |
| Dismissal not allowed on wide, no ball, bye, leg bye | `actions.ts:28` | `matchStore.test.ts:128` (no ball) | `actions.test.ts:250-255` (all) |
| Runs with a dismissal other than run out | `actions.ts:30` | `matchStore.test.ts:130` | `actions.test.ts:260` |
| Balls stored before still replay | replay does not call `refuseWicket`; `saveAction` checks only new rows | **none** | **none** (finding 1) |

`refuseWicket` uses the striker, non-striker and bowler written in the ball. A false value cannot pass: `engine.ts:142-143` refuses a ball whose batters or bowler differ from the replayed state.

`matchStore.test.ts:136` checks that the refused saves wrote nothing. `matchStore.test.ts:137` checks that a good wicket is still saved.

## Findings

### [WARN] lib/domain/actions.test.ts:145 — Integrity (SR-24, AC-91): old refused wickets are not tested

**Code:** `it('on 200 random matches, after every tap, live and from the events M1 would store', () => {`

The random matches make only wickets that are allowed now (`actions.test.ts:115` and `:117`). `engine.test.ts:140` stores a "bowled on a free hit", but `refuseWicket` allows that ball. No test that I read stores a wicket that `refuseWicket` refuses and then opens the match. Examples: bowled on a wide, a caught non-striker, runs with a bowled, the bowler as the catcher.

The behaviour is correct today: `lib/domain/engine.ts` does not import `actions.ts`, and `lib/db/matchStore.ts:146` checks only new rows.

**Attack:** no outside attacker. A later change that moves the check into replay, or runs it on all rows, passes the tests. Then a scorer with such an old match cannot open it.
**Fix:** add one unit test. Put a refused ball (for example bowled on a wide) directly in the stored events, call `loadMatch`, then save one good ball and undo it.

### [NOTE] lib/db/matchStore.ts:146 — Integrity (SR-24): the save check is in one write path only

**Code:** `if (e.kind === 'ball') refuseWicket(e.payload);`

`appendEvent` (`lib/db/repo.ts:264-286`) also stores balls and checks only the form. `lib/db/legacy.ts:298` and `:536` use it. This fits old matches, which must be kept as they are. SR-24 names `saveAction` as the entry point, so the requirement is met. I could not search the repo for other callers of `saveLegacyMatch` or `syncLegacyMatch`.

**Attack:** later code that stores new balls through `appendEvent` skips the wicket rules, and wrong figures are saved.
**Fix:** none needed now. For 005, run `refuseWicket` for new balls on the server (already in `design.md`).

### [NOTE] lib/db/matchStore.test.ts:127 — Integrity (SR-24): some cases are proven only for the function

**Code:** `for (const [over, wicket, why] of [`

The save test does not try a wide, a bye, a leg bye, or a stumping by the bowler. `actions.test.ts` proves these for `refuseWicket`, which the save calls for every new ball.

**Attack:** none today.
**Fix:** optional. Add a wide with `bowled` and a stumping by the bowler to this list.

## Requirements

- **SR-24:** met. All refusals are at save. "Old balls still replay" is met by the code, not by a test (finding 1).
- **SR-16:** met in the changed screens. Names are JSX text in `WicketPanel.tsx:32`, `:50`, in `Pad.tsx`, and in the scorecard (`Scorecard.tsx:35`). None of the files read uses `dangerouslySetInnerHTML`. `e2e/wicket.spec.ts:28` and `:66` use the name `<b>Bri</b> Field` and expect it as plain text. I did not search the whole repo.

## Old matches still open

Met by code read. Replay has no new rule from this change in `actions.ts`, and Undo (`matchStore.ts:137-140`) does not call `refuseWicket`. A stored wicket without a fielder keeps the old text (`engine.ts:231-236`, tested in `engine.test.ts:103-108`). `matchStore.test.ts:21-29` opens a match saved by the old code, but that sample is not shown to contain a refused wicket.

## Other checks

- No secret or key is in `spec.md`, `design.md`, `security-requirements.md` or `tasks.md` of this change. I did not list other files in the folder.
- `design.md` says there is no new dependency. I did not compare `package.json` or the lockfile.
- The changed code has no new shell command, credential or network call in the files read.

## Verdict Rationale

A scorer cannot save any of the wrong wickets named in SR-24, by the pad or by crafted events given to `saveAction`. Names are shown as text. There is no BLOCK. The one WARN is a missing test for old matches, which is cheap to add before merge.
