# Security Requirements: 022-fielders

**Reviewed:** 2026-12-30

## Threat Model

- **Assets:** the dismissals and the figures of bowlers and fielders.
- **Entry points:** the wicket panel; the events given to `saveAction`.
- **Trust boundaries:** scorer input into stored events.

## Requirements

- **SR-24** (without the free hit, which stays in 008) A new ball is refused at save, not only hidden on the pad, when the fielder is outside the bowling XI, is the bowler of a caught or stumped, or is given for a dismissal that has none; when the player out is not at the crease, or is the non-striker for anything but run out; when the dismissal is not allowed on that delivery (wide: run out, stumped or hit wicket; no ball, bye or leg bye: run out); or when runs are given with a dismissal other than run out. Balls stored before this change still replay. (Integrity)

Still in force here: SR-16 (names show as text).
