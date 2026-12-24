# Security Requirements: 008-wicket-and-ball-details

**Reviewed:** 2026-12-25
**Model:** Sonnet 5.6

## Threat Model

- **Assets:** integrity of dismissals and bowler and fielder figures.
- **Entry points:** wicket panel, boundary switch, ball note.
- **Trust boundaries:** scorer input into stored events.

## Requirements

- **SR-24** A new ball is refused at save, not only hidden on the pad, when the fielder is outside the bowling XI or given for a dismissal that has none, the player out is neither batter at the crease (or is the non-striker for anything but run out), or the dismissal is not allowed on that delivery (wide: run out, stumped or hit wicket only; no ball or free hit: run out only), proven by unit tests, while balls stored before this change still replay. (Input)

Still in force here: SR-7 (note limited to 140 characters by the schema) and SR-16 (an e2e test shows a note with HTML characters as plain text).
