# Spec: Swap two teams in the draw

**Change:** 021-swap-draw
**Created:** 2026-12-29
**Status:** Verified

## Overview

The user corrects a random draw without making it again. The assumptions in `001-full-cricket-platform/spec.md` apply.

## Requirements

### Functional Requirements

- **FR-18 (teams of a knockout)** Until the first match starts or has a result, the user can swap two teams of the draw that do not play each other already.

### Non-Functional Requirements

NFR-1 (offline), NFR-4 (fail loud) and NFR-6 (accessibility) of 001 apply.

## Acceptance Criteria

- [ ] **AC-122** After a swap the two teams have each other's place in the bracket, also when one of them has a bye. All other teams stay (unit + e2e).
- [ ] **AC-123** A swap keeps the date and ground of every match. The players and toss are cleared only in the matches whose teams changed (unit).
- [ ] **AC-124** A swap is refused with a message, and nothing is stored, when a match has started or has a result, when the two teams already play each other, when a team is not in the draw, or when the draw has changed since the form was opened (unit + e2e). The page shows the button only for 3 or more teams and while no match has started or has a result (e2e).

**In every change**
- [ ] **AC-40** The swap works with the network off (Playwright offline test).
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** 018 is deployed to Vercel production and checked on the live URL before the first task starts.
- [ ] **AC-58 (SR-16)** Team names show as text; no `dangerouslySetInnerHTML`. The page does not scroll sideways at 375 px with a team name of 40 letters (e2e).
- [ ] **AC-62 (SR-20)** No new dependency; no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **SR-33** The swap is checked again and stored all or nothing (unit). Details: `security-requirements.md`.

## Edge Cases
- 2 teams: they already play each other, so there is no button.
- A walk-over that was taken back: the next match may still hold its old teams. The swap uses the places in the bracket, not the teams of that match.
- The form is open in two tabs: the second swap is refused, because it would take the first one back.
- The setup of a match is open in another tab during the swap: when the swap changed the teams of that match, saving is refused, because the draw sets the teams (SR-32, tested in 018).
