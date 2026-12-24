# Spec: Full cricket platform — teams, tournaments, advanced scoring, stats and online sync

**Change:** 001-full-cricket-platform
**Created:** 2026-12-20
**Status:** 🟡 Draft

## Overview

CricScorer grows from one match in `localStorage` into an offline-first cricket platform. All data lives first in IndexedDB on the device, so every screen works with no internet. When the user signs in (email magic link), the device syncs two ways with a Supabase Postgres database, so the same data shows on all the user's devices. Each match and tournament has an unlisted public link that anyone can open to follow live scores without signing in.

The change adds: teams and player profiles; match setup v2 (toss, playing XI, captain, keeper); richer scoring (fielders, retirements, penalty runs, overs reduction, super over, commentary); tournaments (league, knockout, groups + knockout, fixtures, points table with NRR, bracket, leaderboards); player career and tournament stats.

It ships in five milestones, one PR each: **M1** data foundation + teams/players, **M2** scoring v2, **M3** tournaments, **M4** stats, **M5** login, sync and live links. Each milestone keeps every earlier feature working and is deployed to Vercel before the next starts.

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

**M2 — Match scoring v2**
- **FR-8** New match wizard: pick two different teams (or create one inline), overs per innings (1–50), balls per over (6, or 5 for some formats is out of scope: fixed at 6), ball type (tennis, leather, other), ground and date/time. Optional tournament fixture link.
- **FR-9** Playing XI: choose 2–15 players per side from the squad (or add a new player inline), and mark one captain and one wicket-keeper per side.
- **FR-10** Toss: winner and decision (bat or bowl); this decides who bats first. The toss result shows on the scorecard.
- **FR-11** Scoring keeps all current behaviour (runs 0–7, wide, no ball, bye, leg bye, six wicket types, undo, swap strike, change bowler, strike rotation, end of over, bowler quota, innings end, result) and adds:
  - fielder for caught, run out and stumped (stumped fielder defaults to the keeper); caught-and-bowled shortcut;
  - run out on any delivery type including wides and no balls, with the batter at either end;
  - retired hurt (can return later) and retired out (counts as a wicket);
  - penalty runs (5) to either side;
  - boundary flag so a "4" from running is not counted as a four;
  - free hit after a no ball (only run out is allowed on a free hit; shown on the pad);
  - optional one-line commentary per ball.
- **FR-12** Overs reduction: during the 1st or 2nd innings the scorer can lower the overs of the remaining innings and, in the 2nd innings, enter a revised target. The scorecard shows "Target revised to X from Y overs".
- **FR-13** Super over: when a match is tied and the scorer chooses "Play super over", each side bats one over with up to 3 batters and 1 bowler; repeated super overs are allowed until there is a winner. The result names the super-over winner.
- **FR-14** Match result also supports no result / abandoned, entered by the scorer, with a reason.
- **FR-15** Match list: in progress, upcoming and completed, filterable by team and tournament; resume scoring any in-progress match on the device that owns it.
- **FR-16** Shareable scorecard: copy as text (existing) and a full-page printable scorecard view.

**M3 — Tournaments**
- **FR-17** Create a tournament: name, dates, ball type, overs, format (league, knockout, groups + knockout), points for win / tie / no result (defaults 2 / 1 / 1), and team list (2–32 teams).
- **FR-18** Fixtures: auto-generate round-robin fixtures (single or double) using the circle method, and knockout rounds with byes when the team count is not a power of two. Groups + knockout: 2–8 groups, top N per group qualify, then a seeded knockout. Every fixture's date, time, ground and teams stay editable.
- **FR-19** Points table per group: P, W, L, T, NR, Pts, NRR, sorted by points, then NRR, then head-to-head result, then name. NRR = (runs scored ÷ overs faced) − (runs conceded ÷ overs bowled), where a side bowled out counts its full quota of overs; no-result matches are left out of NRR.
- **FR-20** Knockout bracket view; winners move to the next round automatically when a match is completed; the scorer can set the winner by hand for walk-overs.
- **FR-21** Tournament leaderboards: most runs, most wickets, highest individual score, best bowling figures, most sixes, best strike rate (min 30 balls) and best economy (min 6 overs).
- **FR-22** Tournament admins: the creator enters a co-admin's email and gets an invite link to send them; the app shows the same "Invite created" result whether or not that email has an account. Only a signed-in user whose verified email equals the invited email can accept it. The creator can remove co-admins. Co-admins can edit fixtures and score tournament matches; only the creator can delete the tournament or change admins. (Invites need M5 sign-in; before M5 the UI shows "Sign in to invite co-admins".)

**M4 — Stats**
- **FR-23** Player career stats across all completed matches: matches, innings, not outs, runs, balls, highest score, average, strike rate, 50s, 100s, 4s, 6s, ducks; overs, maidens, runs conceded, wickets, best figures, bowling average, economy, strike rate, 3-wicket and 5-wicket hauls; catches, run outs, stumpings.
- **FR-24** Filters: all matches, one tournament, one team, one ball type.
- **FR-25** Player page shows the career table and the last 10 innings with batting and bowling figures.

**M5 — Login, sync and live links**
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

Each criterion must pass for the change to be considered complete.

**M1**
- [ ] **AC-1** A record of each kind (team, player, squad link, match, ball, tournament) written through the data layer can be read back after a page reload (unit test with fake-indexeddb, and e2e).
- [ ] **AC-2** Loading the app with a `cricscorer.v1` sample match in `localStorage` produces the same score, scorecard and overs view from IndexedDB, and renames the key to `cricscorer.v1.migrated` (unit + e2e).
- [ ] **AC-3** A corrupt `cricscorer.v1` value leaves the key unchanged and shows an error banner (unit).
- [ ] **AC-4** Teams: create, edit, archive, search; duplicate active name for the same owner is refused with a message; short name must be 2–4 letters (e2e).
- [ ] **AC-5** Players: create, edit, archive, search with all FR-5 fields; values outside the allow-lists are refused (unit validation + e2e).
- [ ] **AC-6** A player added to two teams shows in both squads; removing from one keeps the other (e2e).
- [ ] **AC-7** Uploading a 4000×3000 JPEG stores an image no larger than 512×512 and 300 KB; a GIF or a PDF is refused with a message (unit on the resize function + e2e).
- [ ] **AC-8** Navigation shows the five sections on a 375 px and a 1280 px screen with no sideways scroll (e2e screenshot check).

**M2**
- [ ] **AC-9** New match wizard refuses the same team twice, overs outside 1–50, fewer than 2 players per side, and a missing captain or keeper (e2e).
- [ ] **AC-10** Toss winner choosing to bowl makes the other team bat first; the scorecard shows the toss line (unit + e2e).
- [ ] **AC-11** Every existing scoring test in `lib/scoring.test.ts` still passes after moving to player ids (unit).
- [ ] **AC-12** Caught, run out and stumped record the fielder; stumped defaults to the keeper; scorecard dismissal reads `c Fielder b Bowler`, `run out (Fielder)`, `st †Keeper b Bowler`, `c & b Bowler` (unit).
- [ ] **AC-13** Run out on a wide counts the wide and the runs completed; the non-striker can be run out (unit).
- [ ] **AC-14** Retired hurt is not a wicket and the batter can come back; retired out is a wicket (unit).
- [ ] **AC-15** Penalty runs add 5 to the chosen side's extras and total without using a ball (unit).
- [ ] **AC-16** A "4" without the boundary flag adds 4 runs but no four to the batter's 4s count (unit).
- [ ] **AC-17** After a no ball the next legal delivery is marked free hit; on it only run out is offered (unit + e2e).
- [ ] **AC-18** Reducing the 2nd innings to 8 overs with revised target 70 ends the match at 70 or at 8 overs and shows the revised-target line (unit).
- [ ] **AC-19** A tied match offers a super over; the super-over winner is the match winner; a tied super over offers another (unit).
- [ ] **AC-20** No result with reason shows on the result line and counts as NR in tournaments (unit).
- [ ] **AC-21** Matches list filters by status, team and tournament; an in-progress match resumes at the same ball (e2e).
- [ ] **AC-22** Printable scorecard page shows both innings, extras, fall of wickets, bowling, toss and result (e2e).

**M3**
- [ ] **AC-23** Round-robin for n = 2…32 teams gives every pair exactly once (twice for double), no team twice in a round, and a bye each round when n is odd (unit, property test over all n).
- [ ] **AC-24** Knockout for n = 2…32 has ⌈log2 n⌉ rounds and exactly 2^⌈log2 n⌉ − n byes in round 1 (unit).
- [ ] **AC-25** Groups + knockout seeds group winners apart in the knockout (unit).
- [ ] **AC-26** NRR matches worked examples, including a side bowled out in 17.3 of 20 overs (counts 20 overs) and a no-result match (left out) (unit with at least 4 examples checked by hand in the test comments).
- [ ] **AC-27** Points table sorts by points, then NRR, then head-to-head, then name, and uses the tournament's custom points (unit).
- [ ] **AC-28** Completing a knockout match moves the winner into the next round slot; a manual walk-over does the same (unit + e2e).
- [ ] **AC-29** Leaderboards show the right top 5 for a seeded tournament fixture with hand-checked numbers, and apply the minimum balls/overs rules (unit).
- [ ] **AC-30** A co-admin who accepted an invite can edit fixtures and score; they cannot delete the tournament or change admins; a signed-in stranger cannot edit (M5 e2e against Supabase + RLS test).

**M4**
- [ ] **AC-31** Career stats for a seeded set of 5 matches match a hand-checked table for every FR-23 column, including not outs, ducks and best figures tie-break (more wickets, then fewer runs) (unit).
- [ ] **AC-32** Filters by tournament, team and ball type change the numbers as expected (unit).
- [ ] **AC-33** Player page shows the career table and the last 10 innings (e2e).

**M5**
- [ ] **AC-34** Magic-link sign-in works end to end against the Supabase project; signing out on one device ends the session on another (manual check recorded in the verify report, plus an e2e with a test inbox if available).
- [ ] **AC-35** Records made while signed out are uploaded on first sign-in and appear on a second signed-in device (e2e with two browser contexts).
- [ ] **AC-36** Scoring 12 balls offline, then reconnecting, uploads all 12 exactly once; replaying the same outbox again creates no duplicates (unit with a fake server + e2e).
- [ ] **AC-37** Two devices editing the same team name: the later server write wins and both devices show it after the next sync (unit).
- [ ] **AC-38** A viewer on `/live#<shareId>` with no account sees a new ball within 5 s of it being synced (e2e with two contexts).
- [ ] **AC-39** Turning a share link off makes `/live#<oldId>` show "This link is not available", the same text as a never-existing id (e2e).

**All milestones**
- [ ] **AC-40** With the network off after one online visit, every route opens and a full match can be created, scored and viewed (Playwright offline test), including after closing and reopening the browser context.
- [ ] **AC-41** `npm test`, `npm run typecheck` and `npm run build` pass; Playwright e2e passes on Chromium at 375 px and 1280 px.
- [ ] **AC-42** Each milestone is deployed to Vercel production and its main flow is checked on the live URL before the next milestone starts.

**Security** — one criterion per `SR-n` in `security-requirements.md`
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
- [ ] **AC-56 (SR-14)** A test requests `/` and checks CSP (`default-src 'self'`, exact Supabase `https://` and `wss://` origins in `connect-src`, Storage origin in `img-src`, no `unsafe-eval`, `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and HSTS. Set up in M1 with Supabase origins added in M5.
- [ ] **AC-57 (SR-15)** `sw.js` skips non-GET, `/api/*`, any request with `Authorization`, and any cross-origin request; it clears caches on a `logout` message; an e2e test signs in, calls `/api/sync`, and finds nothing under `/api/` in Cache Storage. Set up in M1.
- [ ] **AC-58 (SR-16)** A grep check finds no `dangerouslySetInnerHTML` in `app/`, `components/` or `lib/`; a team named `<img src=x onerror=alert(1)>` renders as text (e2e).
- [ ] **AC-59 (SR-17)** The legacy import and the IndexedDB → sync path use the same `zod` schemas as `/api/sync`; malformed legacy data is rejected (covers AC-3).
- [ ] **AC-60 (SR-18)** Public match/tournament payloads and realtime broadcasts contain no `owner_id`, user ids or emails (unit on the payload mapper + SQL test on the functions).
- [ ] **AC-61 (SR-19)** API routes return `{error:"<code>"}` only; a test forces a database error and checks the body has no SQL or stack text; logging helper redacts tokens and emails (unit).
- [ ] **AC-62 (SR-20)** Every new dependency is listed with a reason in `design.md`; `package-lock.json` is committed; `.env*` is git-ignored; a check finds no key-shaped strings under `.specclaw/changes/`.

## Edge Cases
- Last wicket falls on a no ball run out; innings ends mid-over.
- Target reached on a wide or a no ball, or with penalty runs.
- All batters retired hurt with no one left: innings ends; a returning batter can resume if the scorer undoes.
- Undo across an innings break, across a super over start, and after overs reduction.
- A player in both playing XIs by mistake: refused in the wizard.
- A team archived while it has fixtures: kept on old matches, hidden from new pickers.
- Odd team counts and byes in both round robin and knockout; 2-team tournament.
- NRR when a side has faced 0 balls; tie on points and NRR.
- Sign-in on a device that already holds another user's synced data: data of the other user is removed from the device after confirmation, local unowned data is kept.
- Clock skew between devices: ordering uses server time, never device time.
- Offline image added, then synced later: the blob uploads after sign-in.
- Share id in the URL hash is never sent to the server in request logs.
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
