# Spec: Knockout

**Change:** 018-knockout
**Created:** 2026-12-29
**Status:** Verified

## Overview

The user runs a knockout from the draw to the final. The assumptions in `001-full-cricket-platform/spec.md` apply.

## Requirements

### Functional Requirements

- **FR-18 (knockout part)** Knockout rounds with byes when the team count is not a power of two. Date, time and ground of a match with known teams can be changed until it starts. Until 021 the user changes the teams only by a new draw.
- **FR-20** Knockout bracket view; winners move to the next round automatically when a match is completed; the scorer can set the winner by hand for walk-overs.
- **FR-37** After a tied knockout match the scorer chooses who goes through. The app never chooses.
- **FR-38** A result, walk-over or choice can be taken back until the next match has started. After that it is refused with a clear message.

### Non-Functional Requirements

NFR-1 (offline), NFR-3 (pure functions), NFR-4 (fail loud) and NFR-6 (accessibility) of 001 apply.

## Acceptance Criteria

- [ ] **AC-24** Knockout for n = 2…32 has ⌈log2 n⌉ rounds and exactly 2^⌈log2 n⌉ − n byes in round 1 (unit).
- [ ] **AC-28** Completing a knockout match moves the winner into the next round slot; a manual walk-over does the same (unit + e2e).
- [ ] **AC-116** The form offers league and knockout, and a knockout has no points fields and no points table. (e2e) The format cannot change while there are fixtures (unit).
- [ ] **AC-117** The draw uses every team once. It can be removed and made again (unit + e2e), until the first match starts or is decided by a walk-over (unit).
- [ ] **AC-118** A tied match shows a question who goes through. Nobody moves on before the answer (unit + e2e).
- [ ] **AC-119** Undo of a result: when the next match has not started, it cannot be started until there is a result again, it keeps its date and ground, and another winner takes the place (unit). When it has started, the undo is refused with a message and the score stays (unit + e2e).
- [ ] **AC-120** A walk-over and a choice after a tie can be taken back under the same rule (unit).
- [ ] **AC-121** The bracket shows "Winner of match N" for an unknown team, the byes, and the winner of the tournament after the final. The page does not scroll sideways at 375 px with team names of 40 letters (e2e).

**In every change**
- [ ] **AC-40** With the network off after one online visit, a draw is made and the bracket shows (Playwright offline test).
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** 017 is deployed to Vercel production and checked on the live URL before the first task starts.
- [ ] **AC-58 (SR-16)** Team names show as text; no `dangerouslySetInnerHTML`.
- [ ] **AC-62 (SR-20)** No new dependency; no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **SR-32** Only the bracket decides the teams of a knockout match (unit). Details: `security-requirements.md`.

## Edge Cases
- 2 teams: only a final. 3 teams: one bye, so the final has one known team after the draw.
- 5 teams: three byes, so one match of round 2 has both teams known after the draw.
- Undo, then the same team wins again: the next match keeps also its players and toss.
- Undo, then the other team wins: the next match gets the new team; its players and toss are cleared.
- The tournament is archived while a match is in progress: the match can be finished; nobody moves on.
- A match that has started does not agree with the bracket: the page shows an error and no bracket. A match that has not started may wait with old teams after Undo.
