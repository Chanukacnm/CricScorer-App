# Design: Create a tournament

**Change:** 003-tournaments

- **`lib/db/tournaments.ts`**: `saveTournament(id, details, teamIds)` writes the tournament and its team links in one Dexie transaction through `create`, `update` and `archive`. It checks the rules between fields (dates, number of teams, archived teams) and throws `TournamentRuleError` with a message for the user. The rules of single fields are in `tournamentSchema`. `listTournaments` and `loadTournament` read a tournament together with its teams.
- **No schema change.** The tables `tournaments` and `tournamentTeams` exist since 001. `format` is `league`, `groups` is 1. An edit never changes the format.
- **Taking a team out** sets `deletedAt` on its link, like the squads.
- **`TournamentForm.tsx`** is used for new and edit. A new team inside the form uses `TeamForm` in its place, because a form cannot be inside another form; the typed values stay in the state of `TournamentForm`.
- **Numbers:** an empty field is never read as 0. `Number('')` is 0, and 0 points is a legal value, so the text must be digits.
- **Addresses:** `/tournaments` has the list and the New form, like `/teams`. `/tournament?id=` is new, so it is added to the saved pages in `public/sw.js`.
- **Navigation:** a detail page marks its list in the menu. Before, only `/match` did.
- **Later:** 016 must refuse a change of overs, ball type or teams that breaks fixtures. There are no fixtures yet.
- **New dependencies:** none.
