# Security Requirements: 019-groups-and-knockout

**Reviewed:** 2026-12-30

## Threat Model

- **Assets:** who goes to the knockout; the results of the group matches.
- **Entry points:** the group choice, the question for level teams, a page that is open in two tabs; the stored rows (and, after 005, the sync server).
- **Trust boundaries:** the page into the store code, which checks every rule again inside one transaction.

## Requirements

- **SR-34** `makeKnockout` works out the tables from the stored matches inside its transaction. It takes from the page only the answer for level teams, and accepts only teams from that question, exactly as many as there are free places. It refuses a broken table, a group match in progress and a second knockout. While the knockout exists, group results and the points rules do not change, and no group match starts. A group match has only teams of its group. Each refused action writes nothing (unit test for each). (Integrity)

**For 005:** the server must check the same rules: the group number is 1 to `groups`, the seeds follow from the tables, and group results are locked while there is a knockout.

Still in force here: SR-16 (names show as text), SR-30 (fixtures all or none), SR-31 (a broken match gives no table), SR-32 and SR-33 (the draw).
