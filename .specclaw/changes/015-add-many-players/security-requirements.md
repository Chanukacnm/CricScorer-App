# Security Requirements: 015-add-many-players

**Reviewed:** 2026-12-26

## Threat Model

- **Assets:** player and squad records.
- **Entry points:** free text that is typed or pasted into the names box.
- **Trust boundaries:** form input into IndexedDB.

## Requirements

- **SR-28** The write path in `lib/db/repo.ts`, not only the form, refuses more than 50 names, a name that breaks the player schema and a name twice in one squad list, and then writes nothing, proven by unit tests. (Input)

Still in force here: SR-16 (names show as text) and SR-17 (shared schemas).
