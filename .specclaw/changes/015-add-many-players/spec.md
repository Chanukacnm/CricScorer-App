# Spec: Add many players at once

**Change:** 015-add-many-players
**Created:** 2026-12-26
**Status:** Ready to build

## Overview

The user types or pastes many player names, one on each line, and adds them to a squad with one tap. The assumptions in `001-full-cricket-platform/spec.md` apply.

## Requirements

### Functional Requirements

- **FR-31** Names box on the team page and in the playing XI step. One name on each line. When all the text is on one line, commas separate the names. Empty lines, extra spaces, and a number or bullet in front of a name are removed. The button shows how many players it will add.
- **FR-32** New players get the same start values as the old one-name field: batter, bats right, no bowling style. The box says this.

### Non-Functional Requirements

NFR-1 (offline), NFR-4 (fail loud), NFR-5 (data safety), NFR-6 (accessibility) and NFR-7 (security) of 001 apply.

## Acceptance Criteria

- [ ] **AC-97** A pasted list with empty lines, extra spaces, `1.`, `2)` and `-` gives the clean names in the same order. One line with commas gives the names between them; a comma inside a list of many lines stays in the name (unit).
- [ ] **AC-98** A name shorter than 2 or longer than 60 characters, a name twice in the list, a name already in this squad, an empty list, and more than 50 names are refused with a message that says which name. Nothing is saved (unit).
- [ ] **AC-99** 11 names on the team page make 11 players in that squad with one tap. They are still there after a reload (e2e).
- [ ] **AC-100** 11 names in the playing XI step make 11 players who are in the squad and chosen in the XI. Teams, details and players chosen before stay (e2e).
- [ ] **AC-101** After an error, the typed text stays in the box (e2e).

**In every change**
- [ ] **AC-40** Every route opens and works with the network off after one online visit (Playwright offline test).
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes at 375 px and 1280 px.
- [ ] **AC-58 (SR-16)** A name with HTML shows as text (e2e).
- [ ] **AC-62 (SR-20)** No new dependency; no key-shaped strings under `.specclaw/changes/`.

## Edge Cases
- Same name with other capital letters or more spaces counts as the same name.
- Same name in another team: a new player is made. The box says so before the tap.
- A fast double tap adds the players once.
- The team was archived or removed in another tab: refused, nothing is saved.
- More than 15 names in the playing XI step: all are added and chosen; the step then asks to take some out, as today.
