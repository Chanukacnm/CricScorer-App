# Design: Full cricket platform — teams, tournaments, advanced scoring, stats and online sync

**Change:** 001-full-cricket-platform
**Created:** 2026-12-20

> This design covers the whole platform (M1–M5). Since the split on 2026-12-24, change 001 builds only the M1 parts; changes 002–005 build the rest from this same design.

## Technical Approach

Three layers, each testable alone:

1. **Pure domain (`lib/domain/`)** — scoring engine, NRR, points table, fixtures, bracket, leaderboards and stats. Plain TypeScript functions over plain data, no I/O. This is the only place numbers are computed (NFR-3).
2. **Local data (`lib/db/`)** — Dexie (IndexedDB) schema, repositories per entity, the outbox, the legacy import. UI reads through `useLiveQuery`, so every screen updates when data changes and works offline.
3. **Sync and server (`lib/sync/`, `app/api/`, `supabase/`)** — M5 only. The browser pushes outbox records to `POST /api/sync` and pulls with `GET /api/sync?since=`. The route handler reads the session from `httpOnly` cookies with `@supabase/ssr`, validates with the same `zod` schemas as the local layer, and writes to Postgres **as the signed-in user**, so RLS applies (no service-role key exists in the app, SR-5).

The existing scoring logic (`lib/scoring.ts`) is the base of the new engine. Its rule — every figure is derived from the ordered event log, undo removes the last event — stays. It changes from player indexes to player ids and from one `Ball` type to a small union of events.

## Architecture

```
Browser
  app/(pages, all prerendered, client components)
    └─ hooks (useLiveQuery) ─► lib/db (Dexie: IndexedDB) ◄─ lib/domain (pure)
                                   │ outbox
                                   ▼
                              lib/sync/client ──fetch──► app/api/sync (route handler)
  public/sw.js (app shell + /_next/static cache;                │ @supabase/ssr (cookie session)
               never /api, never cross-origin)                   ▼
                                                           Supabase Postgres (RLS)
  app/live  ──anon rpc get_public_match(share_id)────────► security definer fns
            ◄─realtime broadcast "match:<shareId>" (refetch signal only)
```

**Routes.** All pages are static so the service worker can cache them; ids travel in the query string (`/match?id=…`) because dynamic segments cannot be prerendered for ids that exist only on the device. Share ids travel in the hash (`/live#…`) so they never reach server logs.

| Route | Purpose | Milestone |
|---|---|---|
| `/` | Home: in-progress matches, upcoming fixtures, quick actions | M1 |
| `/matches`, `/match?id=`, `/match/new` | List, score/view, new-match wizard | M2 (M1 keeps current scorer at `/match`) |
| `/match/print?id=` | Printable scorecard | M2 |
| `/teams`, `/team?id=` | Teams list, team + squad | M1 |
| `/players`, `/player?id=` | Players list, profile (+ stats in M4) | M1 / M4 |
| `/tournaments`, `/tournament?id=`, `/tournament/new` | Tournaments, fixtures/table/bracket/leaders tabs | M3 |
| `/profile`, `/login`, `/auth/callback`, `/invite#token` | Account, sign-in, invite accept | M5 |
| `/live#shareId`, `/live-tournament#shareId` | Public live follow | M5 |
| `app/api/auth/sign-in`, `app/api/auth/sign-out`, `app/api/auth/callback` | Magic link via server, cookie session | M5 |
| `app/api/sync`, `app/api/upload`, `app/api/invites`, `app/api/share` | Sync, image upload, co-admin invites, share link on/off | M5 |

## File Changes Map

| File | Action | Description |
|------|--------|-------------|
| `lib/scoring.ts` | Modify → move | Becomes `lib/domain/scoring.ts`; ids instead of indexes, event union, new rules (M2) |
| `lib/scoring.test.ts` | Modify → move | Kept green throughout; extended for M2 rules |
| `lib/domain/types.ts` | Create | Entity and event types shared by all layers |
| `lib/domain/schemas.ts` | Create | `zod` schemas for every entity/event (SR-7, SR-17) |
| `lib/domain/scoring.ts` | Create | Engine v2: fielders, retirements, penalties, free hit, reduction, super over |
| `lib/domain/fixtures.ts` | Create | Circle-method round robin, knockout with byes, groups + knockout seeding |
| `lib/domain/standings.ts` | Create | Points table and NRR |
| `lib/domain/bracket.ts` | Create | Knockout progression |
| `lib/domain/stats.ts` | Create | Career/tournament stats and leaderboards |
| `lib/domain/*.test.ts` | Create | Unit tests per module |
| `lib/db/schema.ts` | Create | Dexie database, versions, indexes |
| `lib/db/repo.ts` | Create | Typed create/update/archive/query helpers; every write also appends to the outbox |
| `lib/db/legacy.ts` | Create | `cricscorer.v1` → IndexedDB move (FR-2, SR-17) |
| `lib/db/images.ts` | Create | Square crop + resize to ≤512 px WebP/JPEG via canvas (FR-7) |
| `lib/db/*.test.ts` | Create | fake-indexeddb tests |
| `lib/sync/client.ts` | Create | Push/pull loop, backoff, status store (M5) |
| `lib/sync/server.ts` | Create | `server-only`; apply a validated batch as the user (M5) |
| `lib/supabase/server.ts`, `lib/supabase/browser.ts` | Create | `server-only` cookie client; anon browser client for live pages |
| `lib/security/env.ts` | Create | Env checks; refuse production start with bypass flags (SR-11) |
| `lib/security/redirect.ts` | Create | Local-path / allow-list redirect check (SR-9) |
| `lib/security/log.ts` | Create | Redacting logger (SR-19) |
| `app/layout.tsx` | Modify | App shell with navigation and status |
| `app/page.tsx` | Modify | Home dashboard |
| `app/(app)/…/page.tsx` | Create | Pages in the routes table |
| `app/api/**/route.ts` | Create | Route handlers in the routes table (M5) |
| `components/scoring/*` | Modify/move | Current `Pad`, `Board`, `Side`, `Scorecard`, `OversView`, `Chip` moved and extended |
| `components/nav/*`, `components/teams/*`, `components/players/*`, `components/match-setup/*`, `components/tournaments/*`, `components/stats/*`, `components/ui/*` | Create | Feature UI |
| `components/Scorer.tsx`, `components/Setup.tsx` | Delete (M2) | Replaced by match page and wizard |
| `public/sw.js` | Modify | Route list, SR-15 rules, logout cache clear |
| `next.config.mjs` | Modify | CSP and security headers (SR-14) |
| `supabase/migrations/0001_schema.sql` | Create | Tables, indexes, CHECK constraints, owner triggers |
| `supabase/migrations/0002_rls.sql` | Create | RLS + policies for every table, storage policies |
| `supabase/migrations/0003_public.sql` | Create | Share ids, `get_public_match`, `get_public_tournament` |
| `supabase/tests/*.sql` | Create | RLS/pgTAP tests (SR-1–4, SR-8, SR-12, SR-13) |
| `e2e/*.spec.ts`, `playwright.config.ts` | Create | Flows, offline, security header and cache tests |
| `scripts/check-bundle.mjs`, `scripts/check-secrets.mjs` | Create | SR-5 and SR-20 checks, run in `npm run check` |
| `docs/supabase-setup.md` | Create | Project setup, env vars, redirect allow-list, OTP limits (SR-9, SR-10) |
| `vitest.config.ts` | Create | jsdom + fake-indexeddb setup |
| `package.json` | Modify | Dependencies and scripts (`test`, `e2e`, `check`) |
| `README.md` | Modify | New features and setup |

## Data Model Changes

**Common columns on every entity row** (local and cloud): `id uuid` (client `crypto.randomUUID()`), `owner_id uuid` (cloud: set by trigger from `auth.uid()`, local: `null` until claimed), `created_at`, `updated_at` (cloud: set by trigger from `now()`; this is the sync clock), `deleted_at` (soft delete), `rev int` (+1 per write).

| Table | Key fields |
|---|---|
| `teams` | name, short_name, colour, logo_path |
| `players` | full_name, short_name, role, bat_hand, bowl_style, jersey, photo_path |
| `squad_members` | team_id, player_id (unique pair) |
| `tournaments` | name, starts_on, ends_on, ball_type, overs, format, groups, qualify_per_group, points_win/tie/nr, share_id, share_enabled |
| `tournament_teams` | tournament_id, team_id, group_no, seed |
| `tournament_admins` | tournament_id, user_id, invited_email_hash, invite_token_hash, accepted_at |
| `matches` | tournament_id?, stage, round, group_no, bracket_slot, team_a, team_b, overs, ball_type, ground, starts_at, toss_winner, toss_decision, xi_a[], xi_b[], captain_a/b, keeper_a/b, status (scheduled, live, completed, abandoned), result jsonb, share_id, share_enabled |
| `match_events` | match_id, seq int, innings int (1, 2, 3+ for super overs), kind, payload jsonb (validated per kind), deleted_at — append-only; unique (match_id, seq) |

**Event kinds** (`match_events.kind`): `ball` (runs 0–7, extra none/wd/nb/b/lb, boundary bool, striker, non_striker, bowler, wicket?: {type, player_out, fielder?}, commentary? ≤140), `retire` (player, hurt|out), `penalty` (to batting|bowling side, runs 5), `reduce` (innings, overs, revised_target?), `bowler_change`, `batter_in`, `swap`, `super_over_start`, `result_override` (no result/abandoned/walk-over + reason). Undo = set `deleted_at` on the last live event; the engine skips deleted events.

**Local Dexie schema (v1):** same tables plus `outbox` (++seq, table, id, op, payload, attempts), `media` (id, blob, mime, uploaded), `meta` (key, value: lastPulledAt, ownerId, migration flags). Indexes: `matches` by `[status+starts_at]`, `tournament_id`; `match_events` by `[match_id+seq]`; `squad_members` by `team_id`, `player_id`.

**Legacy move:** `cricscorer.v1` → 2 teams, 22 players, 1 match with `status` from its result, events mapped from index-based balls to id-based `ball`/`batter_in`/`bowler_change` events. Validated with `schemas.ts` before writing (SR-17).

## API Changes

All responses on error are `{ "error": "<code>" }` with codes `unauthorized`, `invalid_request`, `forbidden_or_missing`, `rate_limited`, `server_error` (SR-19).

- `POST /api/auth/sign-in` `{ email }` → always `200 { ok: true }` (SR-10). Rate limit: 5/hour per email hash, 20/hour per `x-real-ip`.
- `GET /api/auth/callback?code&next` → exchanges the code, sets cookies, redirects to a checked local path (SR-9).
- `POST /api/auth/sign-out` → `signOut({ scope: 'global' })`, clears cookies (SR-11).
- `POST /api/sync` `{ records: [{ table, op: 'upsert'|'delete', row }] }` (≤500 records, ≤256 KB) → `200 { applied: n, serverTime }`; the whole batch runs in one Postgres function call `apply_sync_batch(jsonb)` executed as the user, so it is all-or-nothing (SR-7).
- `GET /api/sync?since=<serverTime>` → `200 { rows: {table: Row[]}, serverTime }`, only rows the user can read under RLS.
- `POST /api/upload` (multipart, 1 file ≤2 MB) → magic-byte check, store `<uid>/<uuid>.<ext>` → `200 { path }` (SR-13).
- `POST /api/invites` `{ tournamentId, email }` → owner only → `200 { link }` same shape for any email (SR-12). `POST /api/invites/accept` `{ token }`.
- `POST /api/share` `{ kind: 'match'|'tournament', id, action: 'enable'|'disable'|'regenerate' }` → `200 { shareId|null }`.
- Postgres functions (anon-callable, `security definer`, `search_path` fixed): `get_public_match(share_id text)`, `get_public_tournament(share_id text)` → mapped payload without owner/user ids or emails, or `null` for any not-viewable id (SR-3, SR-4, SR-18).

## Key Decisions

1. **Dexie over raw IndexedDB** — versioned schema, compound indexes and `useLiveQuery`; raw IndexedDB would mean hand-written migrations and change events. Simpler option rejected: keep `localStorage` — 5 MB cap and no queries make tournaments and stats impractical.
2. **Server route handlers for auth and sync, RLS underneath** — needed for `httpOnly` cookie sessions (SR-11) and server-side schema validation (SR-6/7). RLS stays as the second wall. No service-role key anywhere (SR-5). Simpler option rejected: browser talks to Supabase directly — session would sit in `localStorage`, readable by any injected script.
3. **Append-only events with client UUIDs and per-match `seq`** — sync is idempotent and two devices cannot double-count a ball. A conflicting `seq` for the same match is rejected (one scorer per match).
4. **Last-writer-wins by server `updated_at` for entity rows** — simple and predictable for club data; device clocks are never used for ordering.
5. **Realtime broadcast as a refetch signal only** — viewers re-call `get_public_match`, so anon never needs table `select` and RLS stays closed (SR-3, SR-18). A forged broadcast can only cause a harmless refetch.
6. **Query-string ids and hash share ids** — keeps every page prerendered (offline) and share ids out of logs.
7. **Stats computed on the device** from events with the pure domain functions — no server aggregation to keep in step; fine at club scale (NFR-2). Revisit if a tournament passes ~200 matches.
8. **Milestone PRs** — each milestone is a deployable slice behind no flags; M5 is the only one needing Supabase.

**Dependencies (SR-20):** `dexie`, `dexie-react-hooks` (local DB, decision 1); `zod` (one validation schema set, SR-7/17); `@supabase/supabase-js` (Postgres, auth, storage, realtime); `@supabase/ssr` (cookie sessions in route handlers, SR-11); dev: `fake-indexeddb` (data-layer tests), `@playwright/test` (e2e/offline), `jsdom` (component tests). No UI library: the current hand-written CSS is kept and extended.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Legacy move loses a user's match | Old key kept until the move succeeds; unit + e2e test on the real sample match (AC-2/3) |
| Engine refactor breaks scoring | All existing tests stay green (AC-11); new rules added test-first |
| Sync duplicates or loses balls | Idempotent inserts by id, `(match_id, seq)` unique, all-or-nothing batch function, replay test (AC-36) |
| RLS gap exposes data | RLS-on check (AC-43), policy tests per role (AC-44, AC-50), anon has no table grants (AC-45) |
| Service worker serves stale or private data | Network-first pages, cache only `/_next/static` + app shell, never `/api` or cross-origin, cache version bump per release, clear on logout (AC-57) |
| Supabase not ready when M5 starts | M1–M4 need no backend; M5 starts with `docs/supabase-setup.md` and the user creating the project and env vars |
| Scope is large | Five milestone PRs, each verified and deployed before the next (AC-42) |
| Time zones in fixtures | Store `starts_at` as UTC ISO, show local time |
