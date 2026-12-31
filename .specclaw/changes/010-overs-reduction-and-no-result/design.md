# Design: Overs reduction and no result

**Change:** 010-overs-reduction-and-no-result

The shared design is in `002-match-scoring-v2/design.md`. The events `reduce` and `result_override` are already in the schema.

- **Overs belong to an innings.** `Innings.overs` starts as the overs of the match. `reduce` in the 1st innings lowers it there, and the 2nd innings starts with the same number. In the 2nd innings it is lowered for that innings only. The bowler quota, balls left, run rates, end of innings and the net run rate all read `inn.overs`. The spec first named a function `limits`; a field is simpler.
- **Target.** `State.revised` is the typed target, or null. `target(s)` is the only place that gives the target. The result compares with it, so a win by runs, a win by wickets and a tie follow the revised target. Penalty runs to the side that batted first raise a revised target too.
- **One check for a reduction,** `reduceBlocked`, is used by the action and by the replay. No stored match has this event yet, so the replay can be strict, and a save is refused by it (SR-25). The highest target is 999, set in the schema.
- **No result and abandoned** are the event `result_override`, with a reason. It cannot carry a winner any more, and `walk_over` is taken out of this event: a walk-over is made on the tournament page (SR-26). The replay already refuses every event after a result.
- **Status.** Such a match gets the status `abandoned`, with the same locks as `completed`.
- **Points table and statistics.** The match counts as no result and is left out of the net run rate. The runs and wickets of its players count. Its stored result must be the result of its events, as for every other match. An innings without a ball gives no batting figures, and a match without a ball is not a match in the career. So `FIGURES_VERSION` is 5.
- **Net run rate after a cut of the 2nd innings.** The side that batted first counts the target less 1, over the overs of the other side. This is the rule of the ICC playing conditions. Without it, a side could win and still get a worse net run rate.
- **Knockout.** After a no result the scorer chooses who goes through, as after a tie (`through`).
- **The menu** is now on every screen of a live match, also between the innings, because that is when rain stops many matches. Retire batter shows only when both batters are in.
- **Not here:** a match that is called off before its toss. The scorer can set it up and end it without a ball.
- **For 011:** a super over has its own overs and target. `reduceBlocked` refuses innings 3 and more.
- **New dependencies:** none.

## After the review

- **A chosen bowler can be over the new quota.** If the over has not started, the scorer now chooses again. An over that started goes on.
- **Net run rate:** "Keep target" and the same number typed as a new target now give the same figures. Before, only a typed target was counted over the reduced overs.
- A stopped match no longer shows "Projected" or waiting penalty runs. A long reason breaks inside the result line. A refused value scrolls the page to its message.
- New tests: refused reductions and stops at save, the leaders and the net run rate with a stopped match, the lock of a stopped group match, "Keep target" in the browser.
- Left as it is: a match that stopped before its first ball counts in the points table, but the leaders say that they start after the first finished match, because nobody has figures. A new quota can leave no bowler who may bowl, if a side has few bowlers; then the scorer can undo.
- **For 005** (security review): the replay trusts the form of the payload (`result_override`, `revisedTarget`). Each pulled event needs `matchEventSchema` and then a replay before anything is stored. Status, result and `through` of a pulled match row must be checked against its events, and the server decides who may set `through`.

## After the verify

- PASS. 458 unit tests, 78 browser tests at each size. The check also played 2119 random matches with reductions, stops, penalties and Undo against a separate scorer: they always agreed.
- The check found no test of the required run rate after a reduction. It is now in the browser test.
- The match header and the match card still show the overs from the match setup. The board shows the reduced overs.
- "Reduce overs" and "End match" do not say why they are off while a choice is missing.
- A match that stopped after only a retirement, without a ball, counts for the leaders but not for the career.
