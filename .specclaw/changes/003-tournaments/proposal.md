# Proposal: Tournaments

**Created:** 2026-12-24
**Status:** ✅ Approved

## Problem

Matches are not linked to each other, so an organiser cannot run a tournament with fixtures, a points table and a bracket.

## Proposed Solution

Milestone M3 of the platform plan. It is item 6 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`, with no change in features. The requirements and criteria are in `spec.md`.

## Scope

### In Scope
- FR-17 Create a tournament
- FR-18 Fixtures
- FR-19 Points table per group
- FR-20 Knockout bracket view; winners move to the next round automatically when a match is completed; the scorer can set the winner by hand for walk-overs
- FR-21 Tournament leaderboards
- FR-22 Tournament admins

### Out of Scope
- The other milestones, and everything listed as out of scope in 001.

## Impact

- **Size:** bounded, after the split
- **Depends on:** changes 002, 006, 007 and 014 merged, deployed and checked on the live site. On 2026-12-26 the user chose to build tournaments and then player stats before the scoring extras (008 to 013). Until 010 and 011 are done, tournaments have no rain-shortened matches, no "no result" and no super over.
- **Pull requests:** planned as smaller PRs, so each one stays near the 400-line cap. `/specclaw:plan` must split the task list for this before the build.

**Split:** on 2026-12-26 the user approved `split-plan.md`. This change is now only "Create tournament"; the rest is in 016 to 020.

**Decisions:** approved by the user on 2026-12-20 as part of 001. On 2026-12-24 the user chose to split 001 into one change per milestone. The decisions in the 001 proposal still apply.
