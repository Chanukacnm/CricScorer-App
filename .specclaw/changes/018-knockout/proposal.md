# Proposal: Knockout

**Created:** 2026-12-29
**Status:** ✅ Approved (2026-12-26, as row 5 of `003-tournaments/split-plan.md`; the user said "Start knockout" on 2026-12-29)

## Problem

The app can run only a league. Many club tournaments are a knockout: the team that loses goes out.

## Proposed Solution

A tournament can have the format knockout. The app makes a random draw, shows the bracket, and moves each winner to the next round.

## Scope

### In Scope
- Format knockout for 2 to 32 teams, with byes in the first round
- Random draw; it can be removed and made again before the first match starts
- Bracket on the tournament page; the next match is made when its two teams are known
- Walk-over, and choosing who goes through after a tie
- Undo of a result while the next match has not started
- A link from each tournament match back to its tournament

### Out of Scope
- Groups before the knockout (019), super over (011), no result (010)
- Swapping two teams in the draw (021, taken out because of the size cap)
- Match for the third place; dates for matches whose teams are not known yet
- Walk-over after a match has started

## Impact

- **Size:** bounded
- **Estimated production lines:** about 385 (cap 400)
- **Depends on:** 016

## Open Questions

None.
