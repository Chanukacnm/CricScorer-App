# Design: Tournament leaders

**Change:** 020-tournament-leaders

- **`lib/domain/leaders.ts`** is pure. `playerFigures(state)` takes the batting and bowling figures of one match from `calc`, the same function as the scorecard. `leaders(matches, nameOf)` adds them up and gives the seven lists.
- **One table of rules.** Each list has a title, a text for "nobody", a `key` and a `text`. The key is a list of numbers, bigger is better, compared from left to right. No key means the player is not in the list. Equal keys share a place.
- **Saved figures.** `saveAction` already keeps the innings of a finished match in `meta`. It now keeps the player figures there too, so the page does not read all balls of a big tournament. `FIGURES_VERSION` becomes 2.
- **`keepFigures`** runs when the tournament page opens. It stores the figures of finished matches that have none, or old ones, one match in one short transaction. The tables show after that. So a tournament from before this update is replayed once, not at each visit.
- **Only ids are saved,** never names, so a renamed player shows the new name.
- **`countMatches` in `lib/db/pointsTable.ts`** goes through the finished matches and stops at the first one that cannot be counted. The points table and the leaders both use it.
- **`lib/db/leaders.ts`** loads the lists in one read transaction.
- **Screen:** one list at a time, chosen with a select. Seven lists below each other would push the teams and fixtures far down on a phone.
- **For 010:** a match that stopped early has balls. Its player figures must count. Now `finishedMatch` refuses a no result, an abandoned match or a walk-over that has balls, so 010 must change that.
- **For 011:** a super over must not count in these figures.
- **For 005:** delete `figures:<matchId>` when a match or any of its events comes from the server (events can change while the match row stays the same), and never accept them from a client.
- **New dependencies:** none.
- **Speed, measured in Chrome on a desktop computer** (32 teams, 496 matches of 20 overs, 140,000 events): the first visit after this update takes about 7 s, because it replays all old matches once. Later visits show the points table and the leaders in about 0.5 s, page load included. All saved figures are read in one go.
