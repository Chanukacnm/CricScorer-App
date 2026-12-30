# Proposal: Fielders on wickets

**Created:** 2026-12-30
**Status:** ✅ Approved (2026-12-30, as row 1 of `004-player-stats/split-plan.md`; the user said "Approve and start")

## Problem

The scoring pad does not ask who took a catch or made a run out. The wicket is stored without a name, so catches and run outs can never be counted for a player.

## Proposed Solution

The wicket panel asks for the fielder. "Caught and bowled" gets its own button.

## Scope

### In Scope
- Fielder, or "Not recorded", for caught, run out and stumped. The keeper is offered first for stumped
- "Caught and bowled"
- Wicket rules checked again when the ball is saved

### Out of Scope
- Free hit, "all run, no boundary" and the ball note (stay in 008)
- Catches, run outs and stumpings on the player page (004)
- Adding a fielder to a wicket that is already stored
- A second fielder for a run out

## Impact

- **Size:** bounded
- **Estimated production lines:** about 200 (cap 400)
- **Depends on:** 006, 007

## Open Questions

None.
