# Security Requirements: 020-tournament-leaders

**Reviewed:** 2026-12-30

## Threat Model

- **Assets:** the figures of the players.
- **Entry points:** the stored rows of matches, events and players (and, after 005, the sync server); names typed by users.
- **Trust boundaries:** the stored rows into the figures; names into the page.

## Requirements

- **SR-35** The lists come only from the stored balls of finished matches. Saved figures are used only when their version, the `rev` and the result agree with the match. When one finished match is broken (no result, another result than its balls, a team that is not in the tournament, a missing player), there are no lists and the page names the match. (Integrity)

**For 005:** `figures:*` rows stay on the device. The server never accepts them, and they are deleted when a match or any of its events is pulled.

Still in force here: SR-16 (names show as text), SR-31 (a broken match gives no table).
