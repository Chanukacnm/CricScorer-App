# Design: Scoring screen on the new engine

**Change:** 006-scorer-on-new-engine
**Created:** 2026-12-26 (written down after the build; the approved design is the shared one)

The shared design of milestone M2, approved with the plan, is in `../002-match-scoring-v2/design.md`. This file holds only what is special to 006.

- **Load:** `loadMatch(id)` reads the match, all its events (undone ones too), teams and players in one transaction and replays them.
- **Save:** `saveAction(id, version, change)`. A change is `{ add: rows }` or `{ undo: id of the first event of the last action }`. The rows are made by the screen, so an event has the same id on the screen and in the database.
- **Checks in the transaction:** stored version, next `seq`, same match, schema, and the match can be replayed. Any failure leaves no row.
- **Status and result** are written only when the match ends or opens again.
- **A failed save and a failed read:** the saver refuses the next save, which reads the match again.
- **2nd innings:** `openers` brings in the first two players with the ball that ends the 1st innings, as M1 did.
- **New dependencies:** none.
