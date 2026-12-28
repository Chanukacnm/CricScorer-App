# Security Requirements: 016-league-fixtures

**Reviewed:** 2026-12-28

## Threat Model

- **Assets:** tournament matches and their scores.
- **Entry points:** the fixture buttons; the match setup of a fixture; the `id` in the address of `/tournament` and `/match`.
- **Trust boundaries:** form input and address into IndexedDB.

## Requirements

- **SR-30** The write path, not only the screen, refuses the following, and then writes nothing (unit test for each). (Input)
  - A setup of a tournament match with other overs or ball type than the tournament, with a team that is not in it, or with a tournament that was archived.
  - Making fixtures for an unknown or archived tournament, or when there are fixtures already.
  - Removing fixtures when a match has started.
  - A change of teams, overs or ball type of a tournament with fixtures.

**For 005:** these rules run only on the device. The sync server must check them and the owner again.

Still in force here: SR-16 (names show as text), SR-17 (shared schemas), SR-23 (match rules) and SR-29 (tournament rules).
