# Design: Knockout

**Change:** 018-knockout

- **The draw is the `seed` of each tournament team** (1 to n; the field exists since 001). The bracket is worked out from the seeds and the results each time, so it cannot be wrong after Undo. The place of a match is `round` and `bracketSlot` (0 is the top); the winner of slot s goes to slot s ÷ 2 of the next round.
- **`lib/domain/bracket.ts`** is pure. `bracket(draw, matches)` returns the rounds. Seed 1 meets the last seed, so seeds above n (byes) never meet each other. It throws when a started match does not have the teams that the bracket gives it.
- **`lib/db/knockout.ts`**: `fillBracket` makes each match whose two teams are known, and corrects the teams of a match that has not started. `makeDraw`, `chooseWinner` and `saveAction` call it in their own transaction.
- **Undo keeps the next match** with its date, ground and players, because Undo of the last ball is mostly a wrong tap. The bracket shows "Winner of match N" again, and the start of the next match is refused until there is a result.
- **Tie:** the stored tie result gets an optional field `through`, the team that goes through. Old rows stay valid. The balls still give the tie.
- **Walk-over:** the stored result `walk_over`, on a match that has not started. It has no balls, so `/match` shows only its text.
- **Random draw** is made on the page with `crypto.getRandomValues`, and given to `makeDraw` as an order. So the store code can be tested with a fixed order, and 019 can give its own order.
- **Points fields** are hidden for a knockout. The stored values are the normal 2, 1, 1 and are not used.
- **For 021:** swap the seeds of two teams and call `fillBracket`.
- **For 010:** a no result in a knockout needs a way to choose who goes through.
- **For 019:** a match has the stage `knockout`; the points table must leave it out.
- **One read:** `loadTournament` gives the teams, the draw and the matches from one transaction, so the bracket never sees a new match with an old draw.
- **Balls:** `saveAction` refuses a match that has not started, and a walk-over.
- **Accepted for now:** the setup of a match that waits after an Undo shows the old teams and is refused only at the start; changing the format of a league to knockout and back sets the points to 2, 1, 1 (the fields show it); with a walk-over, "Remove all fixtures" is hidden until it is taken back.
- **New dependencies:** none.
