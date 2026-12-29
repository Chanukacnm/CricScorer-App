# Design: Swap two teams in the draw

**Change:** 021-swap-draw

- **`swapTeams(id, seen, one, two)` in `lib/db/knockout.ts`** gives each of the two teams the place of the other one in the draw (`seed`, 1 to n) and calls `fillBracket`, in one transaction. `fillBracket` already corrects the teams of a match that has not started, keeps its date and ground, and clears the players and toss.
- **Two teams of the same match** are refused. A swap would change nothing in the bracket, but it would clear their players. The check uses the places of `bracket`, because a waiting match may hold old teams.
- **`seen`** is the draw when the form was opened. When the stored draw is different, the swap is refused, so an old form cannot take back a swap of another tab.
- **Page:** `components/tournaments/SwapTeams.tsx` is a form with two selects. Each select leaves out the team chosen in the other one. It uses `run` and `busy` of `FixtureList`, like the other buttons there. "Swap two teams" and "Remove all fixtures" are never open together.
- **Focus** goes to the title of the fixtures after the swap and after Cancel, as for the other actions.
- **An action that succeeds closes an open form**, so a walk-over does not leave a hidden form that comes back after "Undo walk-over".
- **Accepted for now:** when another tab hides the form (walk-over and Undo there, or a new draw), the form can come back and take the focus. A swap from it is checked again, so nothing wrong is stored.
- **For 005:** seeds from the server must be 1 to n, because the swap counts places in the draw.
- **New dependencies:** none. **Schema:** no change.
