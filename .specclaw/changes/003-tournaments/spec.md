# Spec: Create a tournament

**Change:** 003-tournaments
**Created:** 2026-12-24, split on 2026-12-26 (`split-plan.md`)
**Status:** Ready to build

## Overview

The user creates a league tournament, chooses its teams, edits it, sees all tournaments in a list, and can archive one. Fixtures, table, knockout, groups and leaderboards are changes 016 to 020; their text is in `first-plan-spec.md`. The assumptions in `001-full-cricket-platform/spec.md` apply.

## Requirements

### Functional Requirements

- **FR-17 (league part)** Create a tournament: name, start date, end date (optional), ball type, overs, points for win / tie / no result (defaults 2 / 1 / 1), and team list (2–32 teams). The format is league. Other formats are not offered before they work.
- **FR-33** All tournaments are in a list, the newest start date first. Each has a page with its details and teams. It can be edited and archived there.
- **FR-22 (part)** The page says "Sign in to invite co-admins". Invites come with 005.

### Non-Functional Requirements

NFR-1 (offline), NFR-4 (fail loud), NFR-5 (data safety), NFR-6 (accessibility) and NFR-7 (security) of 001 apply.

## Acceptance Criteria

- [ ] **AC-1 (tournament part)** A tournament made on its screen is still there after a page reload, with all its details and teams (e2e).
- [ ] **AC-102** The form refuses with a clear message: a name outside 2–60 characters, no start date, an end date before the start date, overs outside 1–50, points that are empty or not a whole number from 0 to 10, and fewer than 2 teams. What the user typed stays (e2e).
- [ ] **AC-103** Editing changes the details, adds a team and takes a team out. A cancelled edit changes nothing (e2e).
- [ ] **AC-104** A new team can be made inside the form. It is chosen at once, and what was typed before stays (e2e).
- [ ] **AC-105** The list shows name, dates, overs and number of teams, the newest start date first. An archived tournament is not in the list, and its address says that it was not found (e2e).
- [ ] **AC-106** A team that was archived after it joined stays in the tournament and can be kept on an edit. An archived team cannot be added (unit).

**In every change**
- [ ] **AC-40** With the network off after one online visit, every route opens, now also `/tournament`, and a tournament can be created and viewed (Playwright offline test).
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** Before the first task starts, changes 002, 006, 007, 014 and 015 are deployed to Vercel production and checked on the live URL. (The user moved tournaments before 008 to 013 on 2026-12-26.)
- [ ] **AC-58 (SR-16)** A tournament named `<img src=x onerror=alert(1)>` renders as text (e2e). No `dangerouslySetInnerHTML`.
- [ ] **AC-62 (SR-20)** No new dependency; no key-shaped strings under `.specclaw/changes/`.

**Security**
- [ ] **SR-29** The write path refuses a tournament that breaks these rules, and then writes nothing (unit).

## Edge Cases
- Two tournaments can have the same name (for example, each year).
- A fast double tap on Create makes one tournament.
- A team taken out and added again is in the list once.
- The tournament was archived in another tab: the save is refused.
- 2 teams and 32 teams are accepted, 1 and 33 are refused.
