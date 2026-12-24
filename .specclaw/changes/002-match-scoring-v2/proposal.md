# Proposal: Match scoring v2

**Created:** 2026-12-24
**Status:** ✅ Approved

## Problem

The scorer handles only the basic match. It has no toss, playing XI, fielder names, retirements, penalty runs, overs reduction or super over.

## Proposed Solution

Milestone M2 of the platform plan. It is item 5 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`, with no change in features. The requirements and criteria are in `spec.md`.

## Scope

### In Scope
- FR-8 New match wizard
- FR-9 Playing XI
- FR-10 Toss
- FR-11 Scoring keeps all current behaviour (runs 0–7, wide, no ball, bye, leg bye, six wicket types, undo, swap strike, change bowler, strike rotation, end of over, bowler quota, innings end, result) and adds
- FR-12 Overs reduction
- FR-13 Super over
- FR-14 Match result also supports no result / abandoned, entered by the scorer, with a reason
- FR-15 Match list
- FR-16 Shareable scorecard

### Out of Scope
- The other milestones, and everything listed as out of scope in 001.

## Impact

- **Size:** architectural
- **Depends on:** change 001 merged, deployed and checked on the live site.
- **Pull requests:** planned as smaller PRs, so each one stays near the 400-line cap. `/specclaw:plan` must split the task list for this before the build.

**Decisions:** approved by the user on 2026-12-20 as part of 001. On 2026-12-24 the user chose to split 001 into one change per milestone. The decisions in the 001 proposal still apply.
