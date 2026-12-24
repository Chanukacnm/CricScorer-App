# Proposal: Login, cloud sync and live links

**Created:** 2026-12-24
**Status:** ✅ Approved

## Problem

Data stays on one device. Nobody else can follow a match, and a second device starts empty.

## Proposed Solution

Milestone M5 of the platform plan. It is item 2 and 3 of "Proposed Solution" in `001-full-cricket-platform/proposal.md`, with no change in features. The requirements and criteria are in `spec.md`.

## Scope

### In Scope
- FR-26 Sign in with an email magic link (Supabase Auth, PKCE flow)
- FR-27 On first sign-in, all local records with no owner are claimed by the user and uploaded
- FR-28 Two-way sync runs on sign-in, every 30 s while online, on reconnect and after each ball
- FR-29 Live link
- FR-30 Profile page

### Out of Scope
- The other milestones, and everything listed as out of scope in 001.

## Impact

- **Size:** architectural
- **Depends on:** change 004 merged, deployed and checked on the live site.
- **Pull requests:** planned as smaller PRs, so each one stays near the 400-line cap. `/specclaw:plan` must split the task list for this before the build.

**Decisions:** approved by the user on 2026-12-20 as part of 001. On 2026-12-24 the user chose to split 001 into one change per milestone. The decisions in the 001 proposal still apply.
