# Security Requirements: 023-stats-filters

**Reviewed:** 2026-12-30

## Threat Model

- **Assets:** the career figures of the players.
- **Entry points:** the stored rows of matches and events, the saved figures in `meta`; names typed by users; the chosen filter.
- **Trust boundaries:** stored rows into the figures; names into the page.

## Requirements

- **SR-37** A filter never hides a broken match: the check of SR-36 covers all finished matches of the player before a filter is used. The time of an innings comes from its stored balls; a finished match without a ball, or of a tournament that is not stored, is broken. (Integrity)

Still in force here: SR-16 (names show as text), SR-36 (figures only from the stored balls).
