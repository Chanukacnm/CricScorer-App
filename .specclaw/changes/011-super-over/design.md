# Design: Super over

**Change:** 011-super-over
**Created:** 2026-12-31

## Technical Approach

- Innings 3 and 4 are super over 1, innings 5 and 6 are super over 2, and so on. `Innings.so` is the number of the super over, and 0 for the main innings. The same replay and the same `calc` are used.
- `super_over_start` carries the number of the innings that it opens. It is accepted only when the result is a tie. It takes the tie back, so the match is live again until the super over is decided.
- A super over innings has 1 over. It ends after 6 legal balls, 2 wickets (1 for a side of 2 players), or when the target is passed.
- `target(s, k)` gives the target of the pair of innings that `k` is in. A revised target is only for the main innings.
- `inningsScores` and `playerFigures` read the main innings only. So the net run rate, the leaders and the career do not count a super over. The result of the match names the winner of the super over, and the points table and the knockout already work from the result.

## Key Decisions

1. **The side that batted last bats first in the next super over**, also between two super overs (ICC playing conditions).
2. **3 batters are 3 different players.** After a batter retires hurt a third can come in, but not a fourth. The one who is hurt can come back.
3. **A super over cannot be stopped or reduced.** A super over that is not finished leaves the match tied. The scorer uses Undo until the tie is back. Simpler than a new kind of result, and nothing is counted wrong.
4. **Penalty runs in a super over count in that super over only.**
5. **Undo before the first ball of a super over** removes one choice at a time, as at the start of the match. Then it removes the start, and the tie is back.
6. **Every tie offers a super over**, also outside a tournament. Without it the match stays a tie. In a knockout the scorer can still choose who goes through.
7. Figures of older matches do not change, so `FIGURES_VERSION` stays 5. No new dependency. No database change.

## Result texts

- `Match tied. Beta won the super over` and `Match tied. Beta won super over 2`
- `Match tied, super over tied` and `Match tied, 2 super overs tied`

## Risks & Mitigations

- **A started super over takes back a result that others use.** The same lock as for Undo applies: refused when the next knockout match has started, or when the knockout was made from the groups.
- **One save that both starts and finishes a super over** would leave the old tie on the match. `saveAction` therefore updates the result whenever a super over starts.
