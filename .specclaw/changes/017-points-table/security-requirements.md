# Security Requirements: 017-points-table

**Reviewed:** 2026-12-29

## Threat Model

- **Assets:** the points table, which decides who wins the league.
- **Entry points:** the `id` in the address of `/tournament`; the stored matches and balls on the device (and, after 005, from the sync server).
- **Trust boundaries:** stored rows into the page. The change only reads.

## Requirements

- **SR-31** A won or tied match is counted only from a replay of its balls that gives its stored result. When there is no such replay, the page shows an error that names the match, and no table (unit test for both). The replay done with the last ball is saved on this device, and is used while the match row is unchanged. So damage to the balls after that is not seen by the table; opening the match shows it. A no result, abandoned match and walk-over are counted from the match row, because their balls do not decide them. An error of any kind in one match names that match and does not stop the page.

**For 005:** delete the saved figures of a match when a pull writes it or its balls (two devices can reach the same `rev`), never accept figures from a client, and check winner, teams and result on the server. (Integrity)

Still in force here: SR-16 (names show as text) and SR-17 (shared schemas).
