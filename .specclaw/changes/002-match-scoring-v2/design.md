# Design: Match scoring v2 (changes 002 and 006 to 013)

**Change:** 002-match-scoring-v2
**Created:** 2026-12-25

> This is the shared design of milestone M2. Change 002 builds the engine core. The other M2 changes point here. The platform design is in `001-full-cricket-platform/design.md`.

## Technical Approach

The stored events are already id-based (M1 made them so). Today they are turned back into the old index-based match on every read. M2 replaces that step with an engine that reads the events directly.

- **Replay:** `replay(setup, events)` goes through the live events in order and gives the match state: innings, crease, limits and result.
- **Figures:** `calc(state, k)` gives the same fields as the old `calc`, plus ids and fielders. The screens keep their code.
- **Actions:** each scorer action (`playBall`, `bringIn`, `setBowler`, `swap`, later `retire`, `penalty`, `reduce`, `startSuperOver`, `endMatch`) checks the rules on the state and returns the new events. It writes nothing.
- **Undo:** `undoFrom(events)` gives the first event to remove: the last action, with the choices made after it.

## Architecture

```
tap ─► action(state, input) ─► new events ─► replay ─► screen
                                   │
                                   └─► MatchSaver queue ─► matchStore.saveAction (one Dexie transaction, version check) ─► outbox
```

## File Changes Map (change 002)

| File | Action | Description |
|------|--------|-------------|
| `lib/domain/engine.ts` | Create | Replay and figures |
| `lib/domain/engine.test.ts` | Create | Old scoring tests with ids, new rules, stored matches that break newer rules |
| `lib/domain/actions.ts` | Create | Actions and undo |
| `lib/domain/actions.test.ts` | Create | Action rules, comparison with the old engine, speed |
| `lib/domain/types.ts` | Modify | Setup and state types |
| `lib/domain/scoring.ts` | Read only | The old engine, used for comparison |
| `lib/db/legacy.ts` | Read only, or export one helper | Turns old matches into events for the comparison test |

The file maps of the other changes are in their `spec.md` under Approach.

## Data Model Changes

- One new event kind in 009: `innings_end`, with an empty payload. It is added to the zod schema only. Event payloads have no index, so the Dexie version stays 1 and no data is moved.
- All other fields and kinds that M2 needs were added to the schema in M1 (toss, captain, keeper, `retire`, `penalty`, `reduce`, `super_over_start`, `result_override`).

## Key Decisions

1. **A new engine next to the old one, not a rewrite in place.** The old engine keeps the live app working until 006, and it is the reference for the comparison test. Simpler option rejected: change the old engine in place. Every screen would have to change in the same PR, over the 400-line cap.
2. **Rules are checked when an action is made, not when stored events are replayed.** Matches scored in M1 may hold things that are now refused, such as bowled on a free hit. They must still open.
3. **Same output shape as the old `calc`.** It keeps 006 small and makes the comparison exact.
4. **Save only the events of the action.** Today every tap compares the full event list. The version check for two tabs stays.
5. **An old wicket without a fielder shows as today** (`ct b Bowler`). A fielder is never guessed.
6. **The setup stays on `/match?new=1`.** The first design had `/match/new`. The same address needs no new offline page.
7. **In the 1st innings one reduction is for both innings.** If the sides get different overs, the scorer reduces again in the 2nd innings and types the target.
8. **The side that batted second starts the super over.** The app does not block players used in an earlier super over; the scorer decides.
9. **Old code is deleted last, in 013,** in a PR that has almost only deletions and is easy to review.

## Pull requests

| Order | Change | What the user sees | Lines (about) |
|---|---|---|---|
| 1 | 002 engine | nothing | 350 |
| 2 | 006 scorer on new engine | nothing new, all works as before | 330 |
| 3 | 007 match setup | teams, playing XI, captain, keeper, toss, save for later | 390 |
| 4 | 008 wicket and ball details | fielders, free hit, all-run fours, notes | 300 |
| 5 | 009 retire and penalty | retired batters, penalty runs | 280 |
| 6 | 010 overs reduction and no result | rain-shortened and stopped matches | 280 |
| 7 | 011 super over | super over after a tie | 260 |
| 8 | 012 match list and print | Matches page, printable scorecard | 300 |
| 9 | 013 remove old engine | nothing | 390 |

Each PR leaves the app working, so each one can be deployed after its merge.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| New engine gives a different score for a stored match | Comparison on fixed and 200 random matches (AC-63), and a stored copy of M1 data in the browser tests (AC-69) |
| A save loses or doubles a ball | One transaction for each action, version check, the existing two-tab tests stay unchanged (AC-67, AC-68) |
| 007 or 013 goes over 400 lines | The size check runs before each PR. Then 007 moves the toss step, and 013 the sample match, into one more PR |
| A tab with an older app version meets a new event kind | The old version shows "This match cannot be shown" and changes nothing. A reload gives the new version |
| Old engine deleted too early | Fixed expected figures replace the comparison test first (013) |
