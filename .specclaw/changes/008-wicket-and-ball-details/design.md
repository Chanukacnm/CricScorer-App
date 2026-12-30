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
