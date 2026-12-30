# Design: Free hit, all-run fours and ball notes

**Change:** 008-wicket-and-ball-details

The shared design is in `002-match-scoring-v2/design.md`. The stored form of a ball already has `boundary` and an optional `commentary` (at most 140 characters), so the schema does not change.

- **The free hit is worked out in the replay, not stored.** `Innings.free` says that the next ball is a free hit: a no ball sets it, a legal ball clears it, a wide leaves it. Each `Ball` keeps the value it was bowled with (`free`). The pad, the wicket panel and Ball by ball read these.
- **One rule for the wickets.** `wicketsOn(extra, free)` gives only run out on a free hit. The panel shows it, and `refuseWicket(ball, free)` checks it.
- **Checked again at save.** `saveAction` takes `free` from its own replay of the stored balls, not from the caller. So `refuseWicket` now runs after the replay, in the same transaction; a refusal still writes nothing. Replay itself does not refuse: old matches must open.
- **The switch and the note are in the draft** of the scoring screen (`allRun`, `note`). A new `ball` action adds the note, for runs and for a wicket, so there is one place that does it.
- **The text of a 4 or 6** in Ball by ball now follows `boundary`. The saved figures do not change, so `FIGURES_VERSION` stays.
- **`saveAction` awaits our own functions through `inside`.** About 900 fast saves on the build before this change (balls, undo, and a knockout match that ended and was opened again) gave no failure, so this is only a safeguard, and our rule since 004.
- **For 009:** a penalty or a retired batter is not a ball, so it must not change `free`.
- **For 005:** the server must run `refuseWicket` with `free` from its own replay.
- **New dependencies:** none.

## After the review

- **A new event with a used id is refused at save** (security review). Before, it could replace a stored ball, and the free hit was then checked on other balls than the stored ones. The app never makes such a row; the sync of 005 could.
- **Notes also show on the Overs tab.** Ball by ball has only the last 12 balls of the open innings, so older notes could not be read.
- An all-run 4 is no longer bold like a FOUR, and a screen reader hears "Free hit".
- New tests: Undo clears the switch and the note, Change bowler and Swap strike keep them, the switch is off for a wide and a leg bye, and a new innings has no free hit.
- Left as it is: a failed save, or a ball scored in another tab, clears the typed note, as it already does for a chosen extra.

## After the verify

- PASS. 412 unit tests, 74 browser tests at each size.
- No browser test reads the note of a wicket again after a reload, or a note of the first innings on the Overs tab.
