# Design: Match setup, save path and toss

**Change:** 007-match-setup

Split from 007 on 2026-12-26, by the rule in `002-match-scoring-v2/design.md` (Risks): both parts together are about 520 changed lines, over the 400-line cap. The approved shared design is in `../002-match-scoring-v2/design.md`.

- **Save:** `saveSetup(id, setup, status)` in `matchStore.ts` stores a match as `scheduled` or `live`. A match can be started only while it is `scheduled`, so a second tab cannot overwrite a match that is being scored.
- **Rules (SR-23):** `assertMatchRules` in `repo.ts` runs on every new match, and on every change of a setup field. A change of only the status or result skips it, so old rows can still be finished.
- **A live match** needs 2 players a side and a complete toss, or it could not be opened again.
- **The old form** typed players as text. A name that is in both squads and on both sides now becomes two players.
- **Toss:** the engine setup has `toss`. `battingFirst` gives the side that bats first, `tossText` the scorecard line.
- **Step checks:** `components/match-setup/draft.ts` is pure, so each message has a unit test.
- **Openers:** 006 put in the first two players of the 2nd innings. Now the scorer chooses them.
- **Undo before the first ball** takes back one choice. In 002 it did nothing there, but then a wrong opening batter could not be corrected.
- **New dependencies:** none.
