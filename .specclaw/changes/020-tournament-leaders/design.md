# Design: Tournament leaders

**Change:** 020-tournament-leaders

- **`lib/domain/leaders.ts`** is pure. `playerFigures(state)` takes the batting and bowling figures of one match from `calc`, the same function as the scorecard. `leaders(matches, nameOf)` adds them up and gives the seven lists.
- **One table of rules.** Each list has a title, a text for "nobody", a `key` and a `text`. The key is a list of numbers, bigger is better, compared from left to right. No key means the player is not in the list. Equal keys share a place.
- **Saved figures.** `saveAction` already keeps the innings of a finished match in `meta`. It now keeps the player figures there too, so the page does not read all balls of a big tournament. `FIGURES_VERSION` becomes 2. A match that finished before this update is worked out from its balls each time the page opens (already accepted in 017).
- **Only ids are saved,** never names, so a renamed player shows the new name.
- **`countMatches` in `lib/db/pointsTable.ts`** goes through the finished matches and stops at the first one that cannot be counted. The points table and the leaders both use it.
- **`lib/db/leaders.ts`** loads the lists in one read transaction.
- **Screen:** one list at a time, chosen with a select. Seven lists below each other would push the teams and fixtures far down on a phone.
- **For 010:** a match that stopped early has balls. Its player figures must count, but `finishedMatch` gives none for a no result now.
- **For 011:** a super over must not count in these figures.
- **For 005:** delete `figures:*` when a match comes from the server, and never accept them from a client.
- **New dependencies:** none.
