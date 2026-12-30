# Design: Fielders on wickets

**Change:** 022-fielders

The shared design is in `002-match-scoring-v2/design.md`. The stored form of a wicket already has an optional `fielder`, and the scorecard already shows it. So there is no change in the schema or in the replay.

- **One table of rules** in `lib/domain/actions.ts`: `wicketsOn(extra)` gives the ways to get out on a delivery, `FIELDED` the ways that have a fielder. The panel shows them, and `refuseWicket(ball)` checks them. So the panel and the check cannot differ.
- **`refuseWicket` needs only the ball itself.** `playBall` calls it for the action. `saveAction` calls it again for each new ball before it is written. The replay in `saveAction` already refuses a fielder outside the bowling XI and a player out who is not at the crease.
- **Replay does not call it.** Old matches may have wickets that are refused now, and they must open.
- **The keeper is chosen on the screen,** not added by `playBall`. Before, a stumping without a fielder got the stored keeper silently, so "Not recorded" could not be stored.
- **The draft** has `f`: undefined is "not chosen yet", null is "Not recorded".
- **`WicketPanel.tsx`** is moved out of `Pad.tsx`.
- **For 008:** the free hit must limit `wicketsOn` to run out.
- **For 004:** a fielder counts for caught, stumped and run out. For caught and bowled no fielder is stored; the catch is the bowler's.
- **For 005:** the server must run `refuseWicket` for new balls.
- **New dependencies:** none.

## After the review

- A test now stores an older wicket that is refused today (bowled on a wide), opens the match, scores a ball and undoes it.
- Browser tests now cover a keeper who is the bowler: nobody is offered first for stumped, and the wicket cannot be confirmed until the scorer chooses.
- Tapping the way to get out that is already chosen keeps the fielder.
- T39 is taken out of the task list of 008.

## After the verify

- The first final run had one failure on the phone size, in a player page test that this change does not touch (`players.spec.ts:206`): the save waited for more than 5 seconds. The full phone set was run again on the same commit (68 of 68) and that test 10 times alone (10 of 10). A slow computer is the likely cause, not proven.
- No test covers a match with no stored keeper. It uses the same path as a keeper who bowls, which is tested.
