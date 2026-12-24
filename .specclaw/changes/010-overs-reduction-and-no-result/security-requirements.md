# Security Requirements: 010-overs-reduction-and-no-result

**Reviewed:** 2026-12-25
**Model:** Sonnet 5.6

## Threat Model

- **Assets:** target, overs limit and match result.
- **Entry points:** Reduce overs (new overs, typed revised target), End match without a result (typed reason).
- **Trust boundaries:** scorer input into stored events.

## Requirements

- **SR-25** A `reduce` event is refused at save unless it names the current innings (1 or 2), lowers the overs without going below the overs already started, and carries a revised target only in the 2nd innings, as an integer from 1 up to a fixed maximum set in the schema (today it has none), proven by unit tests. (Input)
- **SR-26** A no result or abandoned event with a `winner` is refused (today the schema allows one), and after such an event no further scoring event is accepted until it is undone, proven by unit tests. (Input)

Still in force here: SR-7 and SR-16 (the reason is length-limited and shown as plain text).
