# Spec: Remove the old scoring engine

**Change:** 013-remove-old-engine
**Created:** 2026-12-25
**Status:** 🟡 Draft

## Overview

Delete the unused code. Keep only what the one-time move of the old `cricscorer.v1` match needs. Part of milestone M2. The assumptions in `001-full-cricket-platform/spec.md` apply. New criteria are numbered from AC-63, so no number is used twice in the project.

## Approach

Mostly deletions. The importer keeps its own small copy of the old types and strike rules, and gets the result from the old data. The comparison test of 002 is replaced by fixed expected figures before the old engine is deleted, so the proof is not lost. Design and decisions: `002-match-scoring-v2/design.md`.

Files: `lib/db/legacy.ts`, `lib/db/legacy.test.ts`, `lib/domain/scoring.ts`, `lib/domain/scoring.test.ts`, `lib/scoring.ts`, `lib/domain/sample.ts`, `app/page.tsx`, `components/nav/Startup.tsx`, `components/Setup.tsx`

## Requirements

### Functional Requirements

- **FR-2** (kept) The one-time move of the old `cricscorer.v1` match still works.

### Non-Functional Requirements
- **NFR-1 Offline:** after one online visit, every route opens and every M1–M4 feature works with the network off, including after a browser restart. Verified by an automated offline test.
- **NFR-2 Performance:** scoring a ball updates the screen in under 100 ms on a mid-range phone for a 50-over match (≈ 700 events). Points table and stats for a 32-team tournament compute in under 500 ms.
- **NFR-3 Correctness:** scoring, NRR, fixture generation and stats are pure TypeScript functions in `lib/` with unit tests; no number shown to the user is computed anywhere else.
- **NFR-4 Fail loud:** a missing field needed for a score, result or stat throws a named error and shows an error banner. No silent defaults for runs, wickets, overs, points or results.
- **NFR-5 Data safety:** no data loss across app updates: IndexedDB schema versions migrate forward; the old `localStorage` match is kept until its move succeeds.
- **NFR-6 Accessibility:** 44 px touch targets, visible focus, labels on all inputs, works at 360 px width and in light and dark mode.
- **NFR-7 Security:** see `security-requirements.md` in this folder. The SRs that apply to this change are acceptance criteria below.
- **NFR-8 Hosting:** Next.js on Vercel. Pages stay static (prerendered) so they work offline. Sign-in, sign-out, sync and invites go through Next.js route handlers under `app/api/` that read the user's session from `httpOnly` cookies (`@supabase/ssr`) and act as that user, so Row Level Security applies to every query. The app needs no Supabase service-role key at all. Public live pages call a share-id database function with the anon key.

## Acceptance Criteria

- [ ] **AC-85** `toLegacyMatch`, `syncLegacyMatch`, `loadLegacyMatch`, `saveLegacyMatch` and the old `addBall`, `undo` and `sampleMatch` do not exist any more, and nothing in `app/` or `components/` imports `lib/scoring` or the old engine (check + typecheck).
- [ ] **AC-86** The tests of the old match move (AC-2 and AC-3 of 001) pass with the same input data and the same expected figures (unit + e2e).
- [ ] **AC-87** The sample match shows the same teams, players and score as before (unit).

**In every change**
- [ ] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [ ] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

**Security**
No new requirement for this change. See `security-requirements.md`.

## Edge Cases
- A user who opens the site for the first time since version 1 still gets the old match.
