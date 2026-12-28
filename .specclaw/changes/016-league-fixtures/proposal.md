# Proposal: League fixtures

**Created:** 2026-12-28
**Status:** ✅ Approved (2026-12-26, as row 3 of `003-tournaments/split-plan.md`; the user said "Start fixtures" on 2026-12-28)

## Problem

A tournament has teams but no matches. The organiser must plan every match on paper, and a scored match does not belong to the tournament.

## Proposed Solution

One tap makes all league fixtures. Each fixture is a match that was saved for later: the organiser sets its date, ground and teams, and starts it in the match setup that exists already.

## Scope

### In Scope
- Round robin, single or double, by the circle method, shown by round with the resting team
- Change of date, time, ground and teams of a fixture that has not started
- Start a fixture as a match; its status and result show on the tournament page
- Remove all fixtures, while no match has started
- Refuse a change of teams, overs or ball type while there are fixtures

### Out of Scope
- Points table (017), knockout (018), groups (019), walk-over
- Dates and grounds chosen by the app
- Adding or removing one fixture; replacing a team after a match has started
- Tournament filter on the Matches list (012)

## Impact

- **Size:** bounded
- **Estimated production lines:** about 300 (cap 400)
- **Depends on:** 003

## Open Questions

None.
