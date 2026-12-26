# Proposal: Match setup screens

**Created:** 2026-12-26
**Status:** ✅ Approved (2026-12-25, as part of 007 in the whole M2 plan)

Split from 007 on 2026-12-26, by the rule in `002-match-scoring-v2/design.md` (Risks): both parts together are about 520 changed lines, over the 400-line cap.

## Problem

A new match is typed as free text. It has no ground, date, ball type, playing XI choice, captain, keeper or toss.

## Proposed Solution

Replace the form with three steps: teams and details, playing XI, toss. A match can be saved for later and continued on match day.

Part of milestone M2 (item 5 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`). M2 is split into 9 changes, one small PR each: 002 and 006 to 013.

## Scope

### In Scope
- Three-step setup on `/match?new=1` (same address, so nothing changes for the offline copy)
- New team and new player without leaving the setup
- Save for later (status `scheduled`)
- Toss line on the scorecard

### Out of Scope
- The other M2 changes, and everything listed as out of scope in 001.

## Impact

- **Size:** bounded
- **Estimated production lines:** about 370 (cap 400)
- **Depends on:** 007

## Open Questions

None. Choices made in the plan are listed in `002-match-scoring-v2/design.md`.
