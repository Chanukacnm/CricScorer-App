# Design: Add many players at once

**Change:** 015-add-many-players

- `lib/domain/playerNames.ts` (pure): `parseNames(text)` cleans the text into names, `checkNames(names, taken)` throws `PlayerNamesError` with a message for the user. The length rule comes from `playerSchema`, so the box never accepts what the save refuses.
- `addPlayers(teamId, names)` in `lib/db/repo.ts`: one Dexie transaction reads the squad, checks the names and writes all players and squad links through `create`. An error writes nothing. The check is inside the transaction, so a second tap or a second tab cannot add the same names again.
- `components/players/NamesBox.tsx`: the form, used in both places. On the team page it replaces the one-name field, so there is one way to do it.
- `Wizard.tsx`: the box opens like the New player form (`adding`), because a form cannot be inside another form. Then text that is not saved cannot be lost by a tap on Next.
- **Names are never joined with a player of another team.** Two people can have the same name, and a wrong join would mix their records.
- **New dependencies:** none.
