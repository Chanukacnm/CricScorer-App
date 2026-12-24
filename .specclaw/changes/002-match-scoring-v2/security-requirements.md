# Security Requirements: 002-match-scoring-v2

**Reviewed:** 2026-12-25
**Model:** Sonnet 5.6

## Threat Model

- **Assets:** integrity of scores and results on the device.
- **Entry points:** match events read from IndexedDB (later also from sync).
- **Trust boundaries:** stored rows into the engine.

## Requirements

- **SR-21** When an event cannot be applied (a player outside the needed playing XI, a player in the wrong state such as retiring a batter who is not at the crease or bringing in one who is out, an innings that is not open, or a ball after the innings or match ended), the replay throws a named error with the match id and event `seq` and returns no figures, proven by one unit test for each case. (Input, Errors)

Still in force here: SR-7 and SR-17 for every new or changed event payload (strict schema with limits, checked by `lib/db/repo.ts`).
