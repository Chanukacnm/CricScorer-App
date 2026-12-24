# Spec: Data foundation, navigation, teams and players (M1)

**Change:** 001-full-cricket-platform
**Created:** 2026-12-20
**Status:** 🟡 Draft

## Overview

CricScorer grows from one match in `localStorage` into an offline-first cricket platform. All data lives first in IndexedDB on the device, so every screen works with no internet. When the user signs in (email magic link), the device syncs two ways with a Supabase Postgres database, so the same data shows on all the user's devices. Each match and tournament has an unlisted public link that anyone can open to follow live scores without signing in.

The change adds: teams and player profiles; match setup v2 (toss, playing XI, captain, keeper); richer scoring (fielders, retirements, penalty runs, overs reduction, super over, commentary); tournaments (league, knockout, groups + knockout, fixtures, points table with NRR, bracket, leaderboards); player career and tournament stats.

It ships in five milestones, one PR each: **M1** data foundation + teams/players, **M2** scoring v2, **M3** tournaments, **M4** stats, **M5** login, sync and live links. Each milestone keeps every earlier feature working and is deployed to Vercel before the next starts.

**Split on 2026-12-24:** this change now covers M1 only. M2–M5 are changes 002–005, with their requirements and criteria. The overview and assumptions here still describe the whole platform.

Assumptions (stated, not guessed silently):
- One scorer per match at a time. Others only view.
- "Overs reduction" means the scorer changes the overs and types the revised target. No DLS maths.
- Club scale: a tournament has at most 32 teams; a user has at most a few hundred matches. Stats are computed on the device from ball events.
- The user creates the Supabase project and sets its URL and anon key as Vercel environment variables. The app never uses the Supabase service-role key.

## Requirements

### Functional Requirements

**M1 — Data foundation, navigation, teams and players**
- **FR-1** Local database: teams, players, squads (team ↔ player), matches, ball events, tournaments, tournament teams, invites, media blobs and a sync outbox are stored in IndexedDB. Every record has a random UUID `id`, `createdAt`, `updatedAt` and an optional `deletedAt` (soft delete).
- **FR-2** Data move: on first load, if `localStorage['cricscorer.v1']` holds a match, it is converted into teams, players, a match and ball events in IndexedDB, then the old key is renamed to `cricscorer.v1.migrated`. If the conversion fails, the old key is kept untouched and an error banner explains it.
- **FR-3** Navigation: bottom bar on phones and side bar on wide screens with Home, Matches, Tournaments, Teams, Players. A header shows the online/offline status and a Sign in / profile button.
- **FR-4** Teams: create, edit, archive (soft delete) and search teams. Fields: name (required, 2–40 chars, unique per owner among non-archived teams), short name (2–4 letters, required), colour, logo image (optional).
- **FR-5** Players: create, edit, archive and search players. Fields: full name (required, 2–60 chars), short display name, role (batter, bowler, all-rounder, wicket-keeper), batting hand (right, left), bowling style (none, right-arm fast, right-arm medium, right-arm off-spin, right-arm leg-spin, left-arm fast, left-arm medium, left-arm orthodox, left-arm wrist-spin), jersey number (0–999, optional), photo (optional).
- **FR-6** Squads: add and remove players to a team from the team page; one player can be in many teams.
- **FR-7** Images: logos and photos are cropped square, resized to at most 512×512 and stored as WebP (or JPEG where WebP encode is not supported) under 300 KB in IndexedDB. Only JPEG, PNG and WebP files are accepted, up to 10 MB before resizing.

### Non-Functional Requirements
- **NFR-1 Offline:** after one online visit, every route opens and every M1–M4 feature works with the network off, including after a browser restart. Verified by an automated offline test.
- **NFR-2 Performance:** scoring a ball updates the screen in under 100 ms on a mid-range phone for a 50-over match (≈ 700 events). Points table and stats for a 32-team tournament compute in under 500 ms.
- **NFR-3 Correctness:** scoring, NRR, fixture generation and stats are pure TypeScript functions in `lib/` with unit tests; no number shown to the user is computed anywhere else.
- **NFR-4 Fail loud:** a missing field needed for a score, result or stat throws a named error and shows an error banner. No silent defaults for runs, wickets, overs, points or results.
- **NFR-5 Data safety:** no data loss across app updates: IndexedDB schema versions migrate forward; the old `localStorage` match is kept until its move succeeds.
- **NFR-6 Accessibility:** 44 px touch targets, visible focus, labels on all inputs, works at 360 px width and in light and dark mode.
- **NFR-7 Security:** see `security-requirements.md`. The SRs that apply to M1 are acceptance criteria below; the others are in 005-online-sync.
- **NFR-8 Hosting:** Next.js on Vercel. Pages stay static (prerendered) so they work offline. Sign-in, sign-out, sync and invites go through Next.js route handlers under `app/api/` that read the user's session from `httpOnly` cookies (`@supabase/ssr`) and act as that user, so Row Level Security applies to every query. The app needs no Supabase service-role key at all. Public live pages call a share-id database function with the anon key.

## Acceptance Criteria

Each criterion must pass for the change to be considered complete. Criteria that are not listed are in changes 002–005. AC-42 (deploy and check M1 on the live site) is now the start condition of change 002, because the deploy happens after the merge.

- [ ] **AC-1** A record of each kind (team, player, squad link, match, ball, tournament) written through the data layer can be read back after a page reload (unit test with fake-indexeddb for every kind; e2e for the kinds that have a screen in M1: match and ball, team, player, squad link).
- [ ] **AC-2** Loading the app with a `cricscorer.v1` sample match in `localStorage` produces the same score, scorecard and overs view from IndexedDB, and renames the key to `cricscorer.v1.migrated` (unit + e2e).
- [ ] **AC-3** A corrupt `cricscorer.v1` value leaves the key unchanged and shows an error banner (unit).
- [ ] **AC-4** Teams: create, edit, archive, search; duplicate active name for the same owner is refused with a message; short name must be 2–4 letters (e2e).
- [ ] **AC-5** Players: create, edit, archive, search with all FR-5 fields; values outside the allow-lists are refused (unit validation + e2e).
- [ ] **AC-6** A player added to two teams shows in both squads; removing from one keeps the other (e2e).
- [ ] **AC-7** Uploading a 4000×3000 JPEG stores an image no larger than 512×512 and 300 KB; a GIF or a PDF is refused with a message (unit on the resize function + e2e).
- [ ] **AC-8** Navigation shows the five sections on a 375 px and a 1280 px screen with no sideways scroll (e2e screenshot check).
- [ ] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-47 (SR-5)** No `SUPABASE_SERVICE_ROLE` variable is used anywhere; a build check greps `.next/static` and fails on any `service_role` JWT or secret env name.
- [ ] **AC-56 (SR-14)** A test requests `/` and checks CSP (`default-src 'self'`, no `unsafe-eval`, `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and HSTS. No outside origin is allowed yet.
- [ ] **AC-57 (SR-15)** `sw.js` skips non-GET, `/api/*`, any request with `Authorization`, and any cross-origin request, and it clears caches on a `logout` message (e2e with a test site that answers 200 to all of these).
- [ ] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [ ] **AC-59 (SR-17)** The legacy import uses the shared `zod` schemas; malformed legacy data is rejected (covers AC-3).
- [ ] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

## Edge Cases
- IndexedDB unavailable (private mode on some browsers): show a clear error; do not fall back to `localStorage` silently.

## Dependencies
- `dexie` + `dexie-react-hooks` — IndexedDB with schema versions and live queries (FR-1; plain IndexedDB would need hand-written migrations and change tracking).
- `@supabase/supabase-js` — auth, Postgres access under RLS, realtime broadcast, storage (M5).
- `@supabase/ssr` — reads and writes the Supabase session in `httpOnly` cookies inside Next.js route handlers (SR-11).
- `zod` — one schema set shared by the legacy import, the outbox and `/api/sync` validation (SR-7, SR-17).
- `fake-indexeddb` (dev) — unit tests for the data layer.
- `@playwright/test` (dev) — e2e and offline tests.
- Supabase project created by the user; Supabase CLI used to apply SQL migrations and run RLS tests.
- Vercel environment variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Notes
- Live video streaming, push notifications, DLS, payments, native apps, wagon wheel and multi-scorer editing are out of scope (see proposal).
- The name check decided in the proposal is a short web search for other cricket apps named "CricScorer", reported to the user; it is not a legal clearance and does not block the build.
