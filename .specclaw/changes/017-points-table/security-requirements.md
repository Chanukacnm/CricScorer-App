# Security Requirements: 017-points-table

**Reviewed:** 2026-12-29

## Threat Model

- **Assets:** the points table, which decides who wins the league.
- **Entry points:** the `id` in the address of `/tournament`; the stored matches and balls on the device (and, after 005, from the sync server).
- **Trust boundaries:** stored rows into the page. The change only reads.

## Requirements

- **SR-31** A finished match whose balls cannot be replayed, or whose stored result is not the result of its balls, is never counted: the page shows an error that names the match, and no table (unit test for both). Runs and overs that were saved on this device with the last ball are used only while the match row is unchanged. (Integrity)

Still in force here: SR-16 (names show as text) and SR-17 (shared schemas).
