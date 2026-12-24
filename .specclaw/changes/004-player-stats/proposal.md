# Proposal: Player stats and career records

**Created:** 2026-12-24
**Status:** ✅ Approved

## Problem

Every ball is stored, but a player has no career record on the player page.

## Proposed Solution

Milestone M4 of the platform plan. It is item 7 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`, with no change in features. The requirements and criteria are in `spec.md`.

## Scope

### In Scope
- FR-23 Player career stats across all completed matches
- FR-24 Filters
- FR-25 Player page shows the career table and the last 10 innings with batting and bowling figures

### Out of Scope
- The other milestones, and everything listed as out of scope in 001.

## Impact

- **Size:** architectural
- **Depends on:** change 003 merged, deployed and checked on the live site.
- **Pull requests:** planned as smaller PRs, so each one stays near the 400-line cap. `/specclaw:plan` must split the task list for this before the build.

**Decisions:** approved by the user on 2026-12-20 as part of 001. On 2026-12-24 the user chose to split 001 into one change per milestone. The decisions in the 001 proposal still apply.
