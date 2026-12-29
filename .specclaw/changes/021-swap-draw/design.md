# Design: Swap two teams in the draw

**Change:** 021-swap-draw

- **`swapTeams(id, seen, one, two)` in `lib/db/knockout.ts`** exchanges the `seed` of the two teams and calls `fillBracket`, in one transaction. `fillBracket` already corrects the teams of a match that has not started, keeps its date and ground, and clears the players and toss.
- **Two teams of the same match** are refused. A swap would change nothing in the bracket, but it would clear their players. The check uses the places of `bracket`, because a waiting match may hold old teams.
- **`seen`** is the draw when the form was opened. When the stored draw is different, the swap is refused, so an old form cannot take back a swap of another tab.
- **Page:** `components/tournaments/SwapTeams.tsx` is a form with two selects. Each select leaves out the team chosen in the other one. It uses `run` and `busy` of `FixtureList`, like the other buttons there. "Swap two teams" and "Remove all fixtures" are never open together.
- **Focus** goes to the title of the fixtures after the swap and after Cancel, as for the other actions.
- **New dependencies:** none. **Schema:** no change.
