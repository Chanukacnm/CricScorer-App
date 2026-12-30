# Proposal: Tournament leaders

**Created:** 2026-12-30
**Status:** ✅ Approved (2026-12-26, as row 7 of `003-tournaments/split-plan.md`; the user said "Start leaders" on 2026-12-30)

## Problem

A tournament shows its tables and results, but not who scored the most runs or took the most wickets.

## Proposed Solution

The tournament page gets a part "Leaders" with seven lists. The user picks a list and sees the best five players. The numbers come from the balls of the finished matches.

## Scope

### In Scope
- Most runs, most wickets, highest score, best bowling, most sixes, best strike rate (30 balls or more), best economy (6 overs or more)
- All formats: league, knockout, groups and knockout. Knockout matches count too

### Out of Scope
- Career figures and filters (004)
- Catches, run outs and stumpings (004)
- Figures of a match that stopped early (010) and of a super over (011)

## Impact

- **Size:** bounded
- **Estimated production lines:** about 330 (cap 400; storing the figures of older matches was added after the review)
- **Depends on:** 017, 018, 019

## Open Questions

None.
