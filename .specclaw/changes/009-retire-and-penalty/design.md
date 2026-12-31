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
