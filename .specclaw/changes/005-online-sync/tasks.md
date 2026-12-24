# Tasks: Login, cloud sync and live links

**Change:** 005-online-sync
**Created:** 2026-12-24
**Total Tasks:** 10

## Summary

First plan, moved from 001. The first task needs change 004 to be merged and deployed. `/specclaw:plan` must split this list into smaller PRs before the build.

## Tasks

### Wave 1

- [ ] `T23` — Supabase schema, owner triggers, RLS, storage policies, RLS tests and setup doc (AC-43, AC-44, AC-50, AC-55 policy)
  - Files: supabase/config.toml, supabase/migrations/0001_schema.sql, supabase/migrations/0002_rls.sql, supabase/tests/rls.test.sql, docs/supabase-setup.md
  - Estimate: large
  - Kind: migration
  - Context: 59000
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
- `[>]` Deferred
