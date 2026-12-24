# Spec: Login, cloud sync and live links

**Change:** 005-online-sync
**Created:** 2026-12-24
**Status:** 🟡 Draft, moved from 001. Run `/specclaw:plan` before the build.

## Overview

Milestone M5. The overview and assumptions in `001-full-cricket-platform/spec.md` apply. FR, AC, SR and task numbers are the same as in the first plan, so old reports stay correct.

## Requirements

### Functional Requirements

- **FR-26** Sign in with an email magic link (Supabase Auth, PKCE flow). Sign out ends every session of that user. The app is fully usable signed-out; data stays local until sign-in.
- **FR-27** On first sign-in, all local records with no owner are claimed by the user and uploaded.
- **FR-28** Two-way sync runs on sign-in, every 30 s while online, on reconnect and after each ball. Entity rows use last-writer-wins by server time; ball events are append-only and are inserted by `id` (idempotent); undo marks a ball deleted. A sync failure never blocks scoring: changes wait in the outbox and the header shows "x changes waiting to sync".
- **FR-29** Live link: each match and tournament gets an unguessable share id (128-bit random). `/live#<shareId>` shows the live scoreboard, ball-by-ball feed and scorecard; `/live-tournament#<shareId>` shows fixtures, results, points table, bracket and leaderboards. Viewers need no account and get updates within 5 s of a synced ball. The owner can turn a link off or make a new one.
- **FR-30** Profile page: email, sign out, number of records waiting to sync, "Sync now" and "Export all data" (JSON download is replaced by a Copy button because some embeds block downloads; on the real site a JSON file download is offered too).

### Non-Functional Requirements
- **NFR-1 Offline:** after one online visit, every route opens and every M1–M4 feature works with the network off, including after a browser restart. Verified by an automated offline test.
- **NFR-2 Performance:** scoring a ball updates the screen in under 100 ms on a mid-range phone for a 50-over match (≈ 700 events). Points table and stats for a 32-team tournament compute in under 500 ms.
- **NFR-3 Correctness:** scoring, NRR, fixture generation and stats are pure TypeScript functions in `lib/` with unit tests; no number shown to the user is computed anywhere else.
- **NFR-4 Fail loud:** a missing field needed for a score, result or stat throws a named error and shows an error banner. No silent defaults for runs, wickets, overs, points or results.
- **NFR-5 Data safety:** no data loss across app updates: IndexedDB schema versions migrate forward; the old `localStorage` match is kept until its move succeeds.
- **NFR-6 Accessibility:** 44 px touch targets, visible focus, labels on all inputs, works at 360 px width and in light and dark mode.
- **NFR-7 Security:** see `security-requirements.md`; every SR is an acceptance criterion below.
- **NFR-8 Hosting:** Next.js on Vercel. Pages stay static (prerendered) so they work offline. Sign-in, sign-out, sync and invites go through Next.js route handlers under `app/api/` that read the user's session from `httpOnly` cookies (`@supabase/ssr`) and act as that user, so Row Level Security applies to every query. The app needs no Supabase service-role key at all. Public live pages call a share-id database function with the anon key.

## Acceptance Criteria

- [ ] **AC-30** A co-admin who accepted an invite can edit fixtures and score; they cannot delete the tournament or change admins; a signed-in stranger cannot edit (M5 e2e against Supabase + RLS test).
- [ ] **AC-34** Magic-link sign-in works end to end against the Supabase project; signing out on one device ends the session on another (manual check recorded in the verify report, plus an e2e with a test inbox if available).
- [ ] **AC-35** Records made while signed out are uploaded on first sign-in and appear on a second signed-in device (e2e with two browser contexts).
- [ ] **AC-36** Scoring 12 balls offline, then reconnecting, uploads all 12 exactly once; replaying the same outbox again creates no duplicates (unit with a fake server + e2e).
- [ ] **AC-37** Two devices editing the same team name: the later server write wins and both devices show it after the next sync (unit).
- [ ] **AC-38** A viewer on `/live#<shareId>` with no account sees a new ball within 5 s of it being synced (e2e with two contexts).
- [ ] **AC-39** Turning a share link off makes `/live#<oldId>` show "This link is not available", the same text as a never-existing id (e2e).
- [ ] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** Before the first task of this change starts, M4 (change 004) is deployed to Vercel production and its main flow is checked on the live URL. After this change is merged, M5 is deployed and checked in the same way.
- [ ] **AC-43 (SR-1)** A SQL test fails if any `public` table has RLS off or has no policy; it passes on the committed migrations.
- [ ] **AC-44 (SR-2)** RLS tests: owner and co-admin can write; another signed-in user and anon cannot insert, update or delete any row; a client-sent `owner_id` is replaced by `auth.uid()` (trigger).
- [ ] **AC-45 (SR-3)** Anon has no `select` on any table; public data is reachable only through `get_public_match(share_id)` and `get_public_tournament(share_id)`; share ids are 128-bit `gen_random_bytes` values encoded base64url (22 chars).
- [ ] **AC-46 (SR-4)** A wrong, revoked and never-existing share id give the same status and body; the owner can revoke and regenerate (SQL test + AC-39 e2e).
- [ ] **AC-47 (SR-5)** No `SUPABASE_SERVICE_ROLE` variable is used anywhere; a build check greps `.next/static` and fails on any `service_role` JWT or secret env name.
- [ ] **AC-48 (SR-6)** `POST /api/sync` with no session returns 401; with a session and a foreign `owner_id` in the body, the stored row is owned by the caller (route test).
- [ ] **AC-49 (SR-7)** `/api/sync` rejects: body over 256 KB, over 500 records, unknown entity kind, runs outside 0–7, unknown extra or dismissal type, non-integer numbers, strings over their caps, an event for a match the caller cannot edit, and a reused event id with different content; each rejected batch changes no row and returns `{error:"invalid_request"}` (route tests).
- [ ] **AC-50 (SR-8)** An update to a row owned by another user changes nothing and the batch is rejected; ball events cannot be updated except setting `deleted_at` by an editor of that match (route + RLS tests).
- [ ] **AC-51 (SR-9)** `emailRedirectTo` and the callback `next` accept only local paths starting with `/` (not `//`) or an allow-listed parsed host; `next=https://evil.example` and `next=//evil.example` redirect to `/` (unit). The Supabase redirect allow-list is documented in `docs/supabase-setup.md` with no foreign wildcards.
- [ ] **AC-52 (SR-10)** `/api/auth/sign-in` returns the same 200 body for known and unknown emails; never returns or logs the link; is rate limited per email and per IP taken from Vercel's `x-real-ip` set by the platform; Supabase Auth OTP settings are recorded in `docs/supabase-setup.md` (route test + doc check).
- [ ] **AC-53 (SR-11)** Sign-out calls global sign-out; session cookies are `httpOnly`, `secure`, `sameSite=lax`; startup throws in production if any `*_BYPASS_AUTH`/`DEV_AUTH` style flag is set (unit on the env check + header inspection).
- [ ] **AC-54 (SR-12)** Only the tournament owner can create invites; the invite response is identical for existing and new emails; accepting with a session whose email differs from the invite fails with the same generic error as an invalid invite (route + RLS tests).
- [ ] **AC-55 (SR-13)** Storage policy allows writes only under `<auth.uid()>/`; the upload route checks magic bytes for PNG/JPEG/WebP, refuses SVG and files over 2 MB, and names objects `<uid>/<uuid>.<ext>` (route test + policy SQL test).
- [ ] **AC-56 (SR-14, Supabase part)** The same test also checks the exact Supabase `https://` and `wss://` origins in `connect-src` and the Storage origin in `img-src`.
- [ ] **AC-57 (SR-15, sign-in part)** An e2e test signs in, calls `/api/sync`, and finds nothing under `/api/` in Cache Storage. Offline mode works again after a sign-out (open note N4 from 001).
- [ ] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [ ] **AC-59 (SR-17, sync part)** The IndexedDB → sync path uses the same `zod` schemas as `/api/sync` and the legacy import.
- [ ] **AC-60 (SR-18)** Public match/tournament payloads and realtime broadcasts contain no `owner_id`, user ids or emails (unit on the payload mapper + SQL test on the functions).
- [ ] **AC-61 (SR-19)** API routes return `{error:"<code>"}` only; a test forces a database error and checks the body has no SQL or stack text; logging helper redacts tokens and emails (unit).
- [ ] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

## Edge Cases
- Sign-in on a device that already holds another user's synced data: data of the other user is removed from the device after confirmation, local unowned data is kept.
- Clock skew between devices: ordering uses server time, never device time.
- Offline image added, then synced later: the blob uploads after sign-in.
- Share id in the URL hash is never sent to the server in request logs.
