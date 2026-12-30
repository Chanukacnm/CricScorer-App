# Spec: Free hit, all-run fours and ball notes

**Change:** 008-wicket-and-ball-details
**Created:** 2026-12-25
**Status:** Verified

## Overview

Three additions to the scoring pad: the free hit after a no ball, a switch for a 4 or 6 that was run, and an optional note for each ball. The wicket panel with fielders (AC-12, AC-13, AC-74) was built in `022-fielders`. The assumptions in `001-full-cricket-platform/spec.md` apply.

## Requirements

### Functional Requirements

- **FR-11** (part) On the scoring pad:
  - boundary flag so a "4" from running is not counted as a four;
  - free hit after a no ball (only run out is allowed on a free hit; shown on the pad);
  - optional one-line commentary per ball.

### Non-Functional Requirements

NFR-1 (offline), NFR-3 (pure functions), NFR-4 (fail loud) and NFR-6 (accessibility) of 001 apply.

## Acceptance Criteria

- [ ] **AC-16 (pad part)** With "All run, no boundary" on, a 4 adds 4 runs and no four, and Ball by ball says "4 runs", not "FOUR" (unit + e2e).
- [ ] **AC-17** After a no ball the next legal delivery is a free hit: the pad says so before the ball, and Ball by ball after it. On it only run out is offered (unit + e2e).
- [ ] **AC-75** A note of up to 140 characters is saved with the ball, also with a wicket, and shown as plain text in Ball by ball (the last 12 balls) and under its over on the Overs tab. A longer note is refused by the input and at save (unit + e2e).

**In every change**
- [ ] **AC-40** All three work with the network off (Playwright offline test).
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** 023 is deployed to Vercel production and checked on the live URL before the first task starts.
- [ ] **AC-58 (SR-16)** A note with HTML characters shows as text; no `dangerouslySetInnerHTML`.
- [ ] **AC-62 (SR-20)** No new dependency; no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **AC-91 (SR-24, free hit part)** A wicket other than run out on a free hit is refused when the action is made and again when the ball is saved. Balls stored before this change still open (unit).

## Edge Cases

- A wide or another no ball on a free hit: the free hit stays for the next ball. Also on that wide only run out is allowed.
- Undo of the no ball removes the free hit. Undo of the free hit ball brings it back.
- "All run, no boundary" has no use for a wide, bye or leg bye: they never count as a four. The switch is then not available.
- The switch and the note are only for the next ball. Undo clears them; Swap strike and Change bowler keep them.
- A note of only spaces is not stored.
- A match from before this change with another wicket on a free hit opens with the same score.
- Free hits are used in every match. There is no setting to turn them off.
