# Tasks: Full cricket platform — teams, tournaments, advanced scoring, stats and online sync

**Change:** 001-full-cricket-platform
**Created:** 2026-12-20
**Total Tasks:** 32

## Summary

Five waves, one per milestone and one PR each. Every task carries its own tests (unit and/or e2e); there are no separate "write tests" tasks. The last task of each wave deploys the milestone to Vercel production and checks the main flow on the live URL (AC-42). Waves 1–4 need no backend. Wave 5 starts only after the user has created the Supabase project and set the Vercel environment variables (`docs/supabase-setup.md`, written in T23).

Context = start-up and files read (from `specclaw-budget estimate`) + expected diff at about 60 tokens a line.

## Tasks

### Wave 1 — M1 Data foundation, navigation, teams and players

- [x] `T1` — Tooling: Vitest (jsdom + fake-indexeddb), Playwright, new dependencies, bundle and secrets checks (AC-41, AC-47, AC-62)
  - Files: package.json, vitest.config.ts, playwright.config.ts, scripts/check-bundle.mjs, scripts/check-secrets.mjs, .gitignore
  - Estimate: small
  - Kind: config
  - Context: 39000
  - Notes: add dexie, dexie-react-hooks, zod; dev fake-indexeddb, @playwright/test, jsdom. Scripts: test, e2e, check (typecheck + bundle + secrets). Each dependency's reason is in design.md.

- [x] `T2` — Domain types and zod schemas; move scoring engine to lib/domain with no behaviour change (AC-11, AC-59)
  - Files: lib/domain/types.ts, lib/domain/schemas.ts, lib/domain/scoring.ts, lib/domain/scoring.test.ts, lib/scoring.ts, lib/scoring.test.ts, lib/domain/schemas.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 57000
  - Depends: T1
  - Notes: lib/scoring.ts re-exports from lib/domain/scoring.ts until T16 removes it. Schemas cover every entity and event kind in design.md, with string caps and enums.

- [x] `T3` — Dexie database, repositories, outbox and live-query hooks (AC-1)
  - Files: lib/db/schema.ts, lib/db/repo.ts, lib/db/hooks.ts, lib/db/repo.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T2
  - Notes: every write validates with schemas.ts, bumps rev/updated_at, and appends to outbox. IndexedDB unavailable → throws `StorageUnavailableError` (no localStorage fallback).

- [x] `T4` — Legacy cricscorer.v1 move into IndexedDB (AC-2, AC-3, AC-59)
  - Files: lib/db/legacy.ts, lib/db/legacy.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T3
  - Notes: test uses the real sampleMatch() output and a corrupt value; key renamed only after a successful write.

- [x] `T5` — Image crop and resize to ≤512 px WebP/JPEG under 300 KB, type allow-list (AC-7)
  - Files: lib/db/images.ts, lib/db/images.test.ts
  - Estimate: small
  - Kind: backend
  - Context: 38000
  - Depends: T3
  - Notes: magic-byte check for PNG/JPEG/WebP on the device too; GIF, SVG, PDF refused.

- [x] `T6` — App shell: navigation, header status, home page, current scorer moved to /match reading and writing IndexedDB (AC-8, AC-1)
  - Files: app/layout.tsx, app/page.tsx, app/globals.css, app/match/page.tsx, components/nav/AppNav.tsx, components/nav/Header.tsx, components/scoring/Scorer.tsx, components/scoring/Pad.tsx, components/scoring/Board.tsx, components/scoring/Side.tsx, components/scoring/Scorecard.tsx, components/scoring/OversView.tsx, components/scoring/Chip.tsx, components/OfflineStatus.tsx, e2e/shell.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 59000
  - Depends: T3, T4
  - Notes: moves existing components into components/scoring/; legacy move runs once on app start with an error banner on failure.

- [x] `T7` — Teams list, team page and squad management (AC-4, AC-6, AC-58)
  - Files: app/teams/page.tsx, app/team/page.tsx, components/teams/TeamForm.tsx, components/teams/TeamList.tsx, components/teams/Squad.tsx, components/ui/ImagePicker.tsx, components/ui/SearchBox.tsx, e2e/teams.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T5, T6

- [ ] `T8` — Players list and player profile form (AC-5, AC-7)
  - Files: app/players/page.tsx, app/player/page.tsx, components/players/PlayerForm.tsx, components/players/PlayerList.tsx, e2e/players.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T7

- [ ] `T9` — Security headers and service worker rules; offline e2e; deploy M1 (AC-56, AC-57, AC-40, AC-42)
  - Files: next.config.mjs, public/sw.js, components/OfflineStatus.tsx, e2e/offline.spec.ts, e2e/security-headers.spec.ts
  - Estimate: medium
  - Kind: config
  - Context: 55000
  - Depends: T6, T7, T8
  - Notes: CSP without Supabase origins yet (added in T32). SW: pages network-first with cache fallback for every static route, /_next/static cache-first, skip non-GET, /api/*, Authorization and cross-origin; `logout` message clears caches. After merge: `vercel --prod` and check the live URL.

### Wave 2 — M2 Match scoring v2

- [ ] `T10` — Engine v2 core: id-based events, fielders, run out at either end on any delivery, boundary flag (AC-11, AC-12, AC-13, AC-16)
  - Files: lib/domain/scoring.ts, lib/domain/scoring.test.ts, lib/domain/types.ts, lib/domain/schemas.ts, lib/db/legacy.ts
  - Estimate: large
  - Kind: backend
  - Context: 56000
  - Depends: T9

- [ ] `T11` — Engine v2 events: retired hurt/out, penalty runs, free hit, commentary (AC-14, AC-15, AC-17)
  - Files: lib/domain/scoring.ts, lib/domain/scoring.test.ts, lib/domain/schemas.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T10

- [ ] `T12` — Engine v2 match flow: overs reduction with revised target, super over, no result/abandoned (AC-18, AC-19, AC-20)
  - Files: lib/domain/scoring.ts, lib/domain/scoring.test.ts, lib/domain/result.ts, lib/domain/result.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T11

- [ ] `T13` — New match wizard: teams, overs, ball type, ground, date, playing XI, captain, keeper, toss (AC-9, AC-10)
  - Files: app/match/new/page.tsx, components/match-setup/Wizard.tsx, components/match-setup/TeamStep.tsx, components/match-setup/XiStep.tsx, components/match-setup/TossStep.tsx, e2e/match-setup.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T10

- [ ] `T14` — Scoring screen v2 pad: wicket panel with fielders, run out on extras, boundary toggle, free-hit pad, commentary (AC-12, AC-13, AC-16, AC-17 e2e)
  - Files: app/match/page.tsx, components/scoring/Scorer.tsx, components/scoring/Pad.tsx, components/scoring/WicketPanel.tsx, components/scoring/Board.tsx, e2e/scoring-pad.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T11, T13

- [ ] `T15` — Scoring screen v2 menu: retire, penalty, reduce overs, super over, result override, scorecard lines (AC-14, AC-15, AC-18, AC-19, AC-20 e2e)
  - Files: components/scoring/MatchMenu.tsx, components/scoring/Scorer.tsx, components/scoring/Scorecard.tsx, e2e/scoring-menu.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T12, T14

- [ ] `T16` — Matches list with filters, printable scorecard, remove old Scorer/Setup; deploy M2 (AC-21, AC-22, AC-42)
  - Files: app/matches/page.tsx, app/match/print/page.tsx, components/matches/MatchList.tsx, components/scoring/PrintScorecard.tsx, components/Scorer.tsx, components/Setup.tsx, lib/scoring.ts, lib/scoring.test.ts, e2e/matches.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 58000
  - Depends: T15
  - Notes: old files are deleted, not edited, so the diff is mostly new list and print code.

### Wave 3 — M3 Tournaments

- [ ] `T17` — Fixture generation: round robin (single/double), knockout with byes, groups + knockout seeding (AC-23, AC-24, AC-25)
  - Files: lib/domain/fixtures.ts, lib/domain/fixtures.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T16

- [ ] `T18` — Points table with NRR, knockout progression, leaderboards (AC-26, AC-27, AC-28, AC-29)
  - Files: lib/domain/standings.ts, lib/domain/standings.test.ts, lib/domain/bracket.ts, lib/domain/bracket.test.ts, lib/domain/leaders.ts, lib/domain/leaders.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 56000
  - Depends: T17

- [ ] `T19` — Tournament create, team picker, fixture list and fixture editing; start a fixture as a match (FR-17, FR-18)
  - Files: app/tournaments/page.tsx, app/tournament/new/page.tsx, app/tournament/page.tsx, components/tournaments/TournamentForm.tsx, components/tournaments/Fixtures.tsx, components/tournaments/FixtureEdit.tsx, components/match-setup/Wizard.tsx, e2e/tournament.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T18

- [ ] `T20` — Points table, bracket and leaderboard tabs; walk-over; deploy M3 (AC-28 e2e, AC-42)
  - Files: components/tournaments/PointsTable.tsx, components/tournaments/Bracket.tsx, components/tournaments/Leaders.tsx, app/tournament/page.tsx, e2e/tournament-standings.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T19

### Wave 4 — M4 Stats

- [ ] `T21` — Career and filtered stats engine (AC-31, AC-32)
  - Files: lib/domain/stats.ts, lib/domain/stats.test.ts, lib/domain/test-data.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T20

- [ ] `T22` — Player stats on the player page: career table, filters, last 10 innings; deploy M4 (AC-33, AC-42)
  - Files: app/player/page.tsx, components/stats/CareerTable.tsx, components/stats/RecentInnings.tsx, components/stats/StatsFilter.tsx, e2e/stats.spec.ts
  - Estimate: small
  - Kind: frontend
  - Context: 38000
  - Depends: T21

### Wave 5 — M5 Login, sync and live links (needs Supabase project and env vars)

- [ ] `T23` — Supabase schema, owner triggers, RLS, storage policies, RLS tests and setup doc (AC-43, AC-44, AC-50, AC-55 policy)
  - Files: supabase/config.toml, supabase/migrations/0001_schema.sql, supabase/migrations/0002_rls.sql, supabase/tests/rls.test.sql, docs/supabase-setup.md
  - Estimate: large
  - Kind: migration
  - Context: 59000
  - Depends: T22
  - Notes: user creates the project and sets NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel; Claude never handles keys in pages.

- [ ] `T24` — Share ids, public functions and `apply_sync_batch` with SQL tests (AC-45, AC-46, AC-49 database part, AC-54 RLS part, AC-60)
  - Files: supabase/migrations/0003_public.sql, supabase/migrations/0004_sync.sql, supabase/tests/public.test.sql, supabase/tests/sync.test.sql
  - Estimate: medium
  - Kind: migration
  - Context: 53000
  - Depends: T23

- [ ] `T25` — Security helpers and Supabase clients: env check, redirect check, redacting logger, rate limiter, cookie server client, browser anon client (AC-47, AC-51, AC-53 env, AC-61)
  - Files: lib/security/env.ts, lib/security/redirect.ts, lib/security/log.ts, lib/security/rate-limit.ts, lib/security/security.test.ts, lib/supabase/server.ts, lib/supabase/browser.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T24

- [ ] `T26` — Magic-link auth routes and pages: sign-in, callback, global sign-out, login and profile (AC-34, AC-52, AC-53)
  - Files: app/api/auth/sign-in/route.ts, app/api/auth/callback/route.ts, app/api/auth/sign-out/route.ts, app/login/page.tsx, app/profile/page.tsx, app/api/auth/auth.test.ts, e2e/auth.spec.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T25

- [ ] `T27` — Sync server: /api/sync push and pull with schema validation, identity from session, all-or-nothing batches (AC-48, AC-49, AC-50)
  - Files: app/api/sync/route.ts, lib/sync/server.ts, lib/sync/server.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T26

- [ ] `T28` — Sync client: outbox push, pull since server time, backoff, claim on first sign-in, header status and Sync now (AC-35, AC-36, AC-37)
  - Files: lib/sync/client.ts, lib/sync/client.test.ts, components/nav/Header.tsx, app/profile/page.tsx, e2e/sync.spec.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T27

- [ ] `T29` — Image upload route and media sync (AC-55)
  - Files: app/api/upload/route.ts, lib/sync/media.ts, lib/sync/media.test.ts
  - Estimate: small
  - Kind: backend
  - Context: 38000
  - Depends: T28

- [ ] `T30` — Co-admin invites: create, accept, remove; tournament admin UI (AC-30, AC-54)
  - Files: app/api/invites/route.ts, app/api/invites/accept/route.ts, app/invite/page.tsx, components/tournaments/Admins.tsx, e2e/invites.spec.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T28

- [ ] `T31` — Share links and live pages with realtime refresh (AC-38, AC-39, AC-46, AC-60)
  - Files: app/api/share/route.ts, app/live/page.tsx, app/live-tournament/page.tsx, components/live/LiveMatch.tsx, components/live/LiveTournament.tsx, components/live/ShareButton.tsx, lib/sync/broadcast.ts, lib/sync/public-payload.ts, lib/sync/public-payload.test.ts, e2e/live.spec.ts
  - Estimate: medium
  - Kind: backend
  - Context: 56000
  - Depends: T28

- [ ] `T32` — Final hardening: CSP with Supabase origins, SW authenticated-cache test, full offline run, README, deploy M5 (AC-40, AC-41, AC-42, AC-56, AC-57)
  - Files: next.config.mjs, public/sw.js, e2e/offline.spec.ts, e2e/security-headers.spec.ts, e2e/sw-cache.spec.ts, README.md
  - Estimate: small
  - Kind: config
  - Context: 40000
  - Depends: T29, T30, T31

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred — correctly blocked on a sibling change, not incomplete through any fault of its own; excluded from the incomplete-task count that gates `verify`

Each task lists Files, Estimate, Kind (picks the build agent), Context (token budget, split when over 60000), and optional Depends and Notes.
