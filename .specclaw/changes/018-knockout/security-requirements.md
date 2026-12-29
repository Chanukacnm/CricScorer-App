# Security Requirements: 018-knockout

**Reviewed:** 2026-12-29

## Threat Model

- **Assets:** the bracket, which decides who wins the tournament; the balls of matches already played.
- **Entry points:** the `id` in the address of `/tournament` and `/match`; a page that is open in two tabs; the stored rows (and, after 005, the sync server).
- **Trust boundaries:** the page into the store code, which checks every rule again inside one transaction.

## Requirements

- **SR-32** Only the bracket decides the teams of a knockout match. The setup cannot change them, and a match can start or be won by walk-over only when both teams come from the draw or a decided match. A result is changed only while the next match has not started. The chosen winner is one of the two teams. A match with a walk-over takes no balls. Each refused action writes nothing (unit test for each). (Integrity)

**For 005:** the server must check the same rules: seeds are 1 to n with each number once, one match for each place, `through` and `winner` are teams of the match, and the teams of a match follow from the results.

Still in force here: SR-16 (names show as text), SR-17 (shared schemas) and SR-30 (fixtures all or none).
