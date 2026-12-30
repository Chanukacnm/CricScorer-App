# Proposal: Groups and then a knockout

**Created:** 2026-12-30
**Status:** ✅ Approved (2026-12-26, as row 6 of `003-tournaments/split-plan.md`; the user said "Start groups" on 2026-12-30 and chose the two rules below)

## Problem

Many tournaments start with groups, and the best teams of each group play a knockout. The app has a league and a knockout, but not both together.

## Proposed Solution

A tournament can have the format "Groups and knockout". The user puts every team in a group. Each group has its own fixtures and points table. Then one tap makes the knockout from the tables.

## Decisions of the user (2026-12-30)

- **Fully level teams for the last place:** the scorer chooses who goes through. The app never decides by itself.
- **Groups:** the user chooses the group of each team.

## Scope

### In Scope
- 2 to 8 groups, and the number of teams of each group that go through
- Group fixtures (once or twice) and a points table for each group
- Knockout from the tables: group winners apart, no two teams of one group in the first round (a swap by the user can change that)
- Removing the knockout and making it again until its first match starts

### Out of Scope
- Random groups; best third places across groups
- Walk-over and no result in a group match (010)

## Impact

- **Size:** bounded
- **Estimated production lines:** about 380 (cap 400). If it grows over the cap, it is split.
- **Depends on:** 017, 018, 021

## Open Questions

None.
