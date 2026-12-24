# Security Requirements: 011-super-over

**Reviewed:** 2026-12-25
**Model:** Sonnet 5.6

## Threat Model

- **Assets:** match winner.
- **Entry points:** Play super over, batter and bowler choice.
- **Trust boundaries:** scorer input into stored events.

## Requirements

- **SR-27** A super over start is refused unless the match, or the last super over, is tied, events for innings 3 or later are refused without that start, and each side is held to 3 batters and 1 bowler from its playing XI, proven by unit tests. (Input)
