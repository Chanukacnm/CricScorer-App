# Security Requirements: 003-tournaments

**Reviewed:** 2026-12-26

## Threat Model

- **Assets:** tournament records and their team lists.
- **Entry points:** the tournament form; the `id` in the address of `/tournament`.
- **Trust boundaries:** form input and address into IndexedDB.

## Requirements

- **SR-29** The write path in `lib/db/tournaments.ts`, not only the form, refuses an end date before the start date, fewer than 2 or more than 32 teams, a team twice, an unknown or archived team that is newly added, and any value that breaks `tournamentSchema`. It then writes nothing, proven by a unit test for each. (Input)

**For 005:** the rules of SR-29 run only on the device, and every row also goes to the outbox. The sync server must check the same rules and the owner again.

Still in force here: SR-16 (names show as text) and SR-17 (shared schemas).
