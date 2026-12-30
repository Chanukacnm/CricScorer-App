# Proposal: Fielders, free hit and ball details

**Created:** 2026-12-25
**Status:** ✅ Approved (2026-12-25, whole M2 plan)

**2026-12-30:** the wicket panel (fielders, run outs) was built in `022-fielders`. Left here: the free hit, the "all run, no boundary" switch and the note. The user said "Start 008".

## Problem

The new engine can hold fielders, run outs on extras and all-run fours, but the scoring pad has no buttons for them.

## Proposed Solution

Add these to the scoring pad: a wicket panel with fielder choice, a boundary switch, free hits and an optional note for each ball.

Part of milestone M2 (item 5 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`). M2 is split into 9 changes, one small PR each: 002 and 006 to 013.

## Scope

### In Scope
- Wicket panel with fielder, keeper offered first for stumped, and caught and bowled
- Run out on any delivery, either batter
- "All run, no boundary" switch for 4 and 6
- Free hit after a no ball
- Note of up to 140 characters for a ball

### Out of Scope
- The other M2 changes, and everything listed as out of scope in 001.

## Impact

- **Size:** bounded
- **Estimated production lines:** about 100 (cap 400)
- **Depends on:** 006 and 007

## Open Questions

None. Choices made in the plan are listed in `002-match-scoring-v2/design.md`.
