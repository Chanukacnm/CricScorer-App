# Security Requirements: 021-swap-draw

**Reviewed:** 2026-12-29

## Threat Model

- **Assets:** the draw, which decides who plays whom.
- **Entry points:** the swap form; a page that is open in two tabs; the stored rows (and, after 005, the sync server).
- **Trust boundaries:** the page into the store code, which checks every rule again inside one transaction.

## Requirements

- **SR-33** `swapTeams` reads the tournament, the draw and the matches inside its own transaction. It refuses when the tournament is archived, when it is not a knockout, when there is no draw, when the draw is not the one that the user saw, when a match has started or has a result, when a team is not in the draw, and when both teams are the same or already play each other. A refused or failed swap writes nothing (unit test for each). (Integrity)

**For 005:** the server must check the same rules when it gets changed seeds.

Still in force here: SR-16 (names show as text) and SR-32 (only the bracket decides the teams).
