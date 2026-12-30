# Security Requirements: 008-wicket-and-ball-details

**Reviewed:** 2026-12-30

## Threat Model

- **Assets:** the dismissals and the figures of bowlers; the page that shows a note.
- **Entry points:** the wicket panel, the note input; the events given to `saveAction`.
- **Trust boundaries:** scorer input into stored events; stored text into the page.

## Requirements

- **SR-24** (free hit part; the rest was built in 022) A new ball with a wicket other than run out on a free hit is refused at save, not only hidden on the pad. The free hit comes from the stored balls, not from the caller. Balls stored before this change still replay. (Integrity)

Still in force here: SR-7 (the schema limits a note to 140 characters) and SR-16 (a note shows as plain text; an e2e test uses HTML characters).
