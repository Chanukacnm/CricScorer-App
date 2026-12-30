# Security Requirements: 004-player-stats

**Reviewed:** 2026-12-30

## Threat Model

- **Assets:** the career figures of the players.
- **Entry points:** the stored rows of matches and events, the saved figures in `meta`; names typed by users.
- **Trust boundaries:** stored rows into the figures; names into the page.

## Requirements

- **SR-36** The record comes only from the stored balls of finished matches. Saved figures are used only when their version, the `rev` and the result agree with the match. When one finished match of the player is broken (no result, another result than its balls, figures for a team the player was not in), there is no record and the page names the match. (Integrity)

**For 005:** `figures:*` rows stay on the device, as in 020.

Still in force here: SR-16 (names show as text).
