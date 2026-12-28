# Spec: League fixtures

**Change:** 016-league-fixtures
**Created:** 2026-12-28
**Status:** Verified

## Overview

The user makes all matches of a league with one tap, plans them, and starts them as normal matches. The assumptions in `001-full-cricket-platform/spec.md` apply.

## Requirements

### Functional Requirements

- **FR-18 (league part)** Auto-generate round-robin fixtures (single or double) using the circle method. Every fixture's date, time, ground and teams stay editable until the match starts.
- **FR-34** A fixture starts as a normal match. It keeps the overs and ball type of the tournament. The tournament page shows its status and result.
- **FR-35** All fixtures can be removed and made again while no match has started. While there are fixtures, the teams, overs and ball type of the tournament cannot change.

### Non-Functional Requirements

NFR-1 (offline), NFR-3 (pure functions), NFR-4 (fail loud), NFR-5 (data safety), NFR-6 (accessibility) and NFR-7 (security) of 001 apply.

## Acceptance Criteria

- [ ] **AC-23** Round-robin for n = 2…32 teams gives every pair exactly once (twice for double, once each way round), no team twice in a round, and exactly one resting team in each round when n is odd (unit, over all n).
- [ ] **AC-107** The tournament page makes single or double fixtures and shows them by round, with the resting team. They are still there after a reload (e2e).
- [ ] **AC-108** The date, time, ground and teams of a fixture can be changed and saved, and the user comes back to the tournament. Only the tournament's teams are offered. The overs and ball type are shown and cannot be changed (e2e).
- [ ] **AC-109** A fixture can be started and scored. The tournament page then shows it as in progress, and later with its result (e2e).
- [ ] **AC-110** Fixtures can be removed after a confirm, and made again. When a match has started, the remove is refused and nothing is written (unit); the page does not offer it (e2e).
- [ ] **AC-111** While there are fixtures, an edit of the teams, overs or ball type is refused with a clear message. Name, dates and points can still change (unit + e2e).
- [ ] **AC-112** Home does not list tournament fixtures that have not started. Live and completed tournament matches are on Home (e2e).

**In every change**
- [ ] **AC-40** With the network off after one online visit, fixtures can be made and one can be opened (Playwright offline test).
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** 003 is deployed to Vercel production and checked on the live URL before the first task starts.
- [ ] **AC-58 (SR-16)** Team names show as text; no `dangerouslySetInnerHTML`.
- [ ] **AC-62 (SR-20)** No new dependency; no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **SR-30** The write path refuses the setups and fixture changes listed in `security-requirements.md`, and then writes nothing (unit).

## Edge Cases
- 2 teams: one match, or two for double. 32 teams double: 992 matches, all or none.
- A team that was archived after it joined still gets fixtures and can play them.
- A fast double tap on Make fixtures makes one set.
- A match was started in another tab while the user removes the fixtures: refused.
- The tournament was archived: its fixtures that have not started cannot be opened or started.
