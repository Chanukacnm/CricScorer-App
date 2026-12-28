# Design: League fixtures

**Change:** 016-league-fixtures

- **`lib/domain/fixtures.ts`**: `roundRobin(teamIds, double)` is pure. Circle method: the first team stays, the others turn one place each round. With an odd number, an empty place is added; its opponent rests. The second leg has the same rounds with the teams the other way round.
- **A fixture is a `matches` row** with status `scheduled`, `tournamentId`, `stage: 'league'` and `round`. No schema change: these fields exist since 001.
- **`lib/db/tournaments.ts`**: `makeFixtures` and `removeFixtures`, each in one transaction. Make is refused when there are fixtures already, so a second tap or tab cannot make them twice. Remove archives the rows, and is refused when one of them is not `scheduled`.
- **Edit of the tournament:** `saveTournament` compares teams, overs and ball type with the stored ones when there are fixtures. The user must remove the fixtures first. The app never changes fixtures in the background.
- **Edit and start of a fixture** use the match setup (`Wizard`). With a tournament it opens at the first step, because that has the date and ground. It offers only the tournament's teams (archived ones too, they stay in the tournament), shows the overs and ball type as text, and goes back to the tournament after "Save for later".
- **`saveSetup`** checks the same rules again for a match with a tournament, in its transaction.
- **`FixtureList.tsx`** shows the rounds. **`MatchCard.tsx`** is taken out of Home and used in both.
- **Home** leaves out fixtures that have not started: a league can have 992, and they would hide the other matches. A line there points to Tournaments.
- **Order inside a round:** by date, then by name of the first team. Matches without a date are last.
- **New dependencies:** none.
