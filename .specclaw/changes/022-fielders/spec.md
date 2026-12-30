# Spec: Fielders on wickets

**Change:** 022-fielders
**Created:** 2026-12-30
**Status:** Verified

## Overview

The scorer chooses the fielder when a wicket falls. This is T39 of 008, moved forward for the player statistics. The assumptions in `001-full-cricket-platform/spec.md` apply.

## Requirements

### Functional Requirements

- **FR-11** (part) On the scoring pad: fielder for caught, run out and stumped (stumped fielder defaults to the keeper); caught and bowled; run out on any delivery type including wides and no balls, with the batter at either end.

### Non-Functional Requirements

NFR-1 (offline), NFR-3 (pure functions), NFR-4 (fail loud) and NFR-6 (accessibility) of 001 apply.

## Acceptance Criteria

- [ ] **AC-12 (pad part)** The wicket panel records the fielder for caught, run out and stumped, offers the keeper first for stumped, and has caught and bowled. The scorecard shows the four texts: `c Fielder b Bowler`, `c & b Bowler`, `st †Keeper b Bowler`, `run out (Fielder)` (e2e).
- [ ] **AC-13 (pad part)** A run out of the non-striker on a wide after one completed run gives the right total, extras and batters (e2e).
- [ ] **AC-74** A fielder is never guessed. For caught and run out the scorer must choose a fielder or "Not recorded" before the wicket can be confirmed. "Not recorded" for a stumping stores no fielder (unit + e2e).
- [ ] **AC-136** The bowler of the ball is not offered as the fielder for caught and stumped, and is refused: that is "Caught and bowled" (unit + e2e).

**In every change**
- [ ] **AC-40** A wicket with a fielder can be scored with the network off (Playwright offline test).
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** 020 is deployed to Vercel production and checked on the live URL before the first task starts.
- [ ] **AC-58 (SR-16)** Player names show as text; no `dangerouslySetInnerHTML`.
- [ ] **AC-62 (SR-20)** No new dependency; no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **AC-91 (SR-24)** The wicket rules are checked when the action is made and again when the ball is saved, and balls stored before this change still open (unit). Details: `security-requirements.md`.

## Edge Cases
- Another way to get out is chosen after the fielder: the fielder is cleared.
- The stored keeper is the bowler of this ball, or no keeper is stored: nobody is chosen for stumped; the scorer must choose.
- A team of 2 players: the panel offers only the other player for caught.
- A match from before this change: its wickets keep their text without a fielder.
