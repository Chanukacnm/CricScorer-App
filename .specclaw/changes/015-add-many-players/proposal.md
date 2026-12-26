# Proposal: Add many players at once

**Created:** 2026-12-26
**Status:** ✅ Approved (2026-12-26, as row 1 of `003-tournaments/split-plan.md`)

## Problem

Since 014, every new player needs a form of its own. A tournament with 8 new teams of 11 needs 88 forms.

## Proposed Solution

A box where the user types or pastes many names, one on each line. It is on the team page and in the playing XI step of the match setup.

## Scope

### In Scope
- The names box in both places; it replaces the one-name field on the team page
- Numbers and bullets in front of a pasted name are removed
- All names are saved together, or none

### Out of Scope
- Role, batting hand, bowling style and photo (changed later on the player page)
- Import from a file
- Joining a typed name with a player of another team: "Add players" on the team page does that

## Impact

- **Size:** bounded
- **Estimated production lines:** about 150 (cap 400)
- **Depends on:** 014

## Open Questions

None.
