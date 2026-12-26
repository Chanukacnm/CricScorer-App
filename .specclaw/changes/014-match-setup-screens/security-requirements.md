# Security Requirements: 014-match-setup-screens

**Reviewed:** 2026-12-25
**Model:** Sonnet 5.6

## Threat Model

- **Assets:** match records (teams, playing XI, toss).
- **Entry points:** the three setup steps, inline new team and new player, a saved `scheduled` match that is opened again.
- **Trust boundaries:** form input into IndexedDB.

## Requirements

- **SR-23** The write path in `lib/db/repo.ts`, not only the form, refuses a match with the same team on both sides, a player twice in one XI or in both XIs, a captain or keeper outside their own XI, or a toss winner that is neither team, proven by a unit test for each (values not yet chosen on a `scheduled` match stay allowed). (Input)

Still in force here: SR-16 (team, player and ground names, toss line) and SR-17 (inline team and player use the shared schemas).
