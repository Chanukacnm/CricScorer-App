# Security Requirements: 006-scorer-on-new-engine

**Reviewed:** 2026-12-25
**Model:** Sonnet 5.6

## Threat Model

- **Assets:** stored ball events of a live match.
- **Entry points:** scoring taps and undo, from one or more tabs.
- **Trust boundaries:** screen state into IndexedDB.

## Requirements

- **SR-22** A save or undo made from a stale screen (another tab saved after it was read) writes no event, match or outbox row, a failed action leaves none of its rows behind, and only an explicit undo sets `deletedAt` on events, and then only on those of the last action, proven by tests. (Input, Errors)
