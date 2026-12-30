# Design: Groups and then a knockout

**Change:** 019-groups-and-knockout

- **No schema change.** `groups`, `qualifyPerGroup`, `groupNo`, `seed` and the stage `group` exist since 001.
- **`loadTournament` returns `groups`**: the team ids of each group. A league and a knockout have one group with all teams, so the fixtures and tables use the same code for a league and for groups.
- **The group of a team** is stored at once when the user chooses it (`setGroup`), so nothing is lost by a reload.
- **`lib/domain/groups.ts`** is pure. `cut(rows, n)` gives the teams that are surely through and the level teams to choose from. `seedGroups` orders them: all winners by group letter, then all second teams, and so on. Inside each of these it picks an order where the first round has no two teams of one group.
- **`Standing.level`** is true when a team is level in everything with the row above it, so only the name decides the order.
- **`lib/db/groups.ts`**: `setGroup` and `makeKnockout`. `makeKnockout` works out the tables again inside its transaction, so an old page cannot send a wrong team through. It stores the seeds and calls `fillBracket` of 018. Teams that are out have the seed null.
- **Lock:** while knockout matches exist, `assertGroupsOpen` refuses Undo of a group result and the start of a group match, and `saveTournament` refuses other points. Otherwise the draw would not agree with the tables. "Remove the knockout" opens the groups again.
- **Matches not played** (rain, team did not come) do not stop the tournament. The page says how many there are before the knockout is made. It offers the knockout only after the first group match has a result, so that nobody makes it by mistake at the start.
- **Page:** the knockout is above the tables, the group fixtures are at the end. `FixtureList` shows one stage at a time. "Swap two teams" (021) works for the knockout part too.
- **A group that is removed** clears the group of its teams, so an old choice does not come back.
- **Accepted for now:** a swap in the draw can put two teams of one group in the first round (it is the choice of the user); a locked group match can be opened in the setup and is refused only at the start; a team that has not played stands above a team with the same points that lost, because it has no net run rate (counted as 0).
- **For 010:** a match that gets the status `abandoned` needs the same lock as `completed`.
- **New dependencies:** none.
