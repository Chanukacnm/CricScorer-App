# Design: Retired batters and penalty runs

**Change:** 009-retire-and-penalty

The shared design is in `002-match-scoring-v2/design.md`. The events `retire` and `penalty` are already in the schema. One new kind is added: `innings_end`, with an empty payload.

- **Marks between the balls.** `Innings.marks` holds each penalty and each retirement, with the number of balls bowled before it. `calc` applies them in that order, so the fall of wickets has the right score. A mark is not a ball: it changes no over, no bowler and no free hit.
- **Retired hurt** empties the end and puts the player in `Innings.away`. `bringIn` allows a player who is in `away`. On the scorecard they are "retired hurt", and "not out" once they are back.
- **Retired out** is a wicket (Law 25.4.3). No bowler gets it. It counts as out for the average.
- **Penalty runs** (Law 41.17) go to the total and to the extras, not to a bowler, an over or a partnership. For the bowling side in the first innings they wait in `Innings.owe` and start the next innings. In the second innings they raise the total of the first innings, and with it the target.
- **One place ends an innings.** `endIfDone` runs after a ball, a retirement, a penalty, and when an innings starts. So 5 waiting runs that already pass the target end the match.
- **End innings.** `onlyHurtLeft` is true when an end is empty and every other player is out or retired hurt. Only then the button shows and the replay accepts `innings_end`. No stored match has this event yet, so the replay can be strict here.
- **Net run rate.** An innings closed in this way counts its full overs, as when a side is all out (`Innings.allOut`).
- **The menu** is a new panel, opened by More on the pad. `menu` is in the draft of the scoring screen. A chosen extra and a typed note stay, because the next ball is not bowled yet. They are cleared when the innings or the match ends.
- **Undo** already treats every event that is not a choice as an action, so it needs no change. Its button now names what it removes.
- **`FIGURES_VERSION` stays:** no finished match has these events, so its figures are the same.
- **For 005:** the server gets these rules from the replay. `retire` with a batter who is not at the crease and an early `innings_end` are refused there.
- **For 011:** in a super over, penalty runs to the bowling side need their own rule.
- **New dependencies:** none.

## After the review

- **A match that ends without a ball can be saved** (security review). Penalty runs and retirements alone can end a match. Its time is then that of its first event.
- **Undo on the scoring screen names a retirement, a penalty or an end of innings.** For a ball or a choice it stays "Undo".
- **More is also on the bowler screen**, so a batter can retire between overs.
- Long team names without a space break inside the buttons and the yellow line. The Retire batter button says what is missing.
- New tests: the key `u` while the menu is open, a note is cleared when the innings ends, waiting penalty runs that only level the scores, and a match without a ball.
- Left as it is: opening the menu does not move the focus, like the other panels. Penalty runs after the last ball of a match need Undo first. If a side wins with penalty runs before it faces a ball, and it is the only match of both teams, the net run rate is a dash. The time of a match without a ball is not the time of play, only of its first choice.
- **For 005:** check each pulled event with `matchEventSchema` before it is stored, because the replay trusts the form of the payload.

## After the verify

- PASS. 436 unit tests, 76 browser tests at each size. The check also played 3000 random matches with retirements, returns, penalties and Undo: the replay and the figures always agreed.
- The run rate and Projected on the board count penalty runs like other runs.
- No test checks that a chosen extra is cleared at the end of an innings (the note is checked), or reads the scorecard page of an innings that started with penalty runs, or uses a long team name in the menu.
