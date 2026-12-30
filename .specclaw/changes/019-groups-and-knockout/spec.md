# Spec: Groups and then a knockout

**Change:** 019-groups-and-knockout
**Created:** 2026-12-30
**Status:** Verified

## Overview

The user runs a tournament with groups first and a knockout after that. The assumptions in `001-full-cricket-platform/spec.md` apply.

## Requirements

### Functional Requirements

- **FR-17 (groups part)** The form offers "Groups and knockout" with the number of groups (2 to 8) and how many teams of each group go through.
- **FR-18 (groups part)** The user puts each team in a group. Every team plays the others of its group once or twice. Then the best teams of each group play a seeded knockout.
- **FR-19 (per group)** Each group has its own points table with the same order rules. Knockout matches do not count in it.
- **FR-39** When teams are level on points, net run rate and wins between them for the last place that goes through, the scorer chooses. The app never chooses.
- **FR-40** The page offers the knockout after the first group match has a result. The user makes it when no group match is in progress. Matches that are not played do not count, and the page says how many. After that the group results and the points rules are locked, until the knockout is removed.

### Non-Functional Requirements

NFR-1 (offline), NFR-3 (pure functions), NFR-4 (fail loud) and NFR-6 (accessibility) of 001 apply.

## Acceptance Criteria

- [ ] **AC-25** For 2 to 8 groups and every possible number of teams that go through (32 or less in all): the group winners are the first seeds, so they meet as late as possible, and no two teams of one group meet in the first round (unit).
- [ ] **AC-125** The form refuses fewer than 2 or more than 8 groups, and more teams going through than there are teams. Groups cannot change while there are fixtures (unit). The form shows the two fields only for this format (e2e).
- [ ] **AC-126** The user chooses a group for each team, and the choice is kept after a reload (e2e). Fixtures are refused when a team has no group, or a group has fewer than 2 teams or fewer than go through (unit).
- [ ] **AC-127** The fixtures have only pairs of the same group, once or twice (unit). A fixture can change only to teams of its group (unit + e2e).
- [ ] **AC-128** Each group shows its own table. Results of the knockout do not change the tables (unit + e2e).
- [ ] **AC-129** The best teams of each table go to the knockout. For a full tie at the last place the page asks, and nothing is stored before the answer is complete (unit + e2e).
- [ ] **AC-130** The knockout is refused while a group match is in progress or a table is broken. After it is made, a group result cannot be undone, a group match cannot start, and the points rules cannot change. When the knockout is removed, all are possible again (unit). It can be removed until its first match starts or is decided (unit).

**In every change**
- [ ] **AC-40** Groups, fixtures and the knockout can be made with the network off (Playwright offline test).
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** 021 is deployed to Vercel production and checked on the live URL before the first task starts.
- [ ] **AC-58 (SR-16)** Team names show as text; no `dangerouslySetInnerHTML`. No sideways scroll at 375 px with a team name of 40 letters (e2e).
- [ ] **AC-62 (SR-20)** No new dependency; no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **SR-34** Only the stored tables decide who goes to the knockout (unit). Details: `security-requirements.md`.

## Edge Cases
- Groups of different sizes: allowed.
- Three level teams for one place, or for two places: the page asks for exactly that number.
- Teams that are level but all go through, or all go out: no question. The order between them is by name; the user can swap them in the draw (021).
- The number of groups is made smaller: teams of a removed group have no group until the user chooses again.
- 2 groups with 1 team each going through: only a final.
