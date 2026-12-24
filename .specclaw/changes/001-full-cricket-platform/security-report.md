# Security Report: 001-full-cricket-platform

**Reviewed:** 2026-12-24
**Model:** Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

Scope is milestone M1 only. Login, API routes, Supabase and sync are in change 005-online-sync.

This is a code read. No test, build, script or scanner was run. No `.env` file was read. No preset or review-pack Security rules block was given, so the review uses the threat model, the security requirements and the specclaw-specific checks.

## Threat Model

- **Assets:** teams, players (names, photos), matches and ball events on the device, the old `cricscorer.v1` save, the content of the public GitHub repository, secrets of later milestones (the app reads none today).
- **Entry points:** forms (team, player, squad, match setup), image upload to IndexedDB, legacy `localStorage` import, `?id=` and `?new=` query values, service worker fetch, install and message handlers, repo check scripts.
- **Trust boundaries:** browser storage into the app; service worker cache; repository and build output to the public. M1 has no server code, no accounts and no data shared between users.

## Summary

7 findings: 0 BLOCK, 0 WARN, 7 NOTE.

## Earlier WARN findings (security-report-m1.md)

| Earlier finding | Status | Evidence in the current files |
|---|---|---|
| WARN 1: secret patterns miss new Supabase keys and database addresses | Fixed | `scripts/check-secrets.mjs:10-11` has `sb_secret_` and Postgres address patterns. `scripts/check-bundle.mjs:10` has `sb_secret_`, `postgres://`, `postgresql://`. |
| WARN 2: service worker saves every same-origin GET | Fixed | `public/sw.js:74-92`. Page loads are not written to the cache. The only write while running is for `/_next/static/` (`:83-84`). Icons and manifest are read only (`:90-91`). Other requests are not handled. |
| WARN 3: the cache test cannot fail | Fixed | `e2e/sw-rules.spec.ts:13-23` answers 200 for `/api/sync`, `/private` and a second origin. `:58-60` checks that none of them is saved. It would fail if the Authorization or origin check is removed, or if the worker saves all GETs again. |

On WARN 3: the `/api` line at `public/sw.js:69` is now a second guard only. If only that line is removed, `/api/*` is still not saved, so the test still passes. This is not a gap today.

## Requirements

| SR | Status | Evidence |
|----|--------|----------|
| SR-1 | not applicable in this change | No Supabase schema or migrations. |
| SR-2 | not applicable in this change | No server writes. `ownerId` is null on create (`lib/db/repo.ts:126`). |
| SR-3 | not applicable in this change | No public read path. `shareId` is null (`lib/db/legacy.ts:292`). |
| SR-4 | not applicable in this change | No share links. |
| SR-5 | met | No source file read for this review uses a secret or a service-role variable. `next.config.mjs:38` publishes only a build id. Bundle check: `scripts/check-bundle.mjs:36-46`. See NOTE 1. |
| SR-6 | not applicable in this change | No sync endpoint. |
| SR-7 | not applicable in this change | No endpoint. Shared schemas exist for later use (`lib/domain/schemas.ts:66-213`). |
| SR-8 | not applicable in this change | No server updates or deletes. |
| SR-9 | not applicable in this change | No sign-in or callback. |
| SR-10 | not applicable in this change | No sign-in. |
| SR-11 | not applicable in this change | No sessions or cookies. The Sign in button is disabled (`components/nav/Header.tsx:12`). |
| SR-12 | not applicable in this change | No invites. |
| SR-13 | not applicable in this change | No Storage buckets. The device-side checks hold: 10 MB cap and magic bytes (`lib/db/images.ts:35-44`), re-encode to WebP or JPEG (`lib/db/images.ts:121-145`). |
| SR-14 | met | `next.config.mjs:7-29` and `:41` set CSP (`default-src 'self'`, no `unsafe-eval`, `frame-ancestors 'none'`), nosniff, Referrer-Policy and HSTS on all routes. Test: `e2e/security-headers.spec.ts:12-37`. Supabase origins belong to 005. |
| SR-15 | met | `public/sw.js:66-70` skips non-GET, other origins, `/api` and `Authorization`. `:74-92` saves only build files while running. `:46-53` clears all caches on `logout`. Test: `e2e/sw-rules.spec.ts:41-70`. The signed-in API test belongs to 005. See NOTE 3. |
| SR-16 | met | No `dangerouslySetInnerHTML` in the `app/`, `components/` and `lib/` files read. Names are shown as React text (`components/teams/TeamList.tsx:73`, `components/nav/Startup.tsx:35`). Tests: `e2e/teams.spec.ts:72-86`, `e2e/players.spec.ts:203-217`. See NOTE 4. |
| SR-17 | met | Strict legacy schema (`lib/db/legacy.ts:88-128`, `:240-245`), shared schema check on every row (`lib/db/repo.ts:107-111`), one transaction (`lib/db/legacy.ts:326-337`). Bad data is refused (`lib/db/legacy.test.ts:97-128`). |
| SR-18 | not applicable in this change | No Realtime or public payloads. |
| SR-19 | not applicable in this change | No API or sync routes. |
| SR-20 | met | Reasons at `design.md:140`. `package-lock.json` is in the git index and its root entry matches `package.json`. `.gitignore:10` ignores `.env*`, and no `.env` file is in the git index. No key-shaped string seen under `.specclaw/changes/`. |

## Public repository check

I read the source files, the tests, the config files and the text files under `.specclaw/` that are in the git index. I saw no key, token, password, database address or customer data. Test data uses made-up names. Task reports show only local folder paths such as `/c/Projects/crease`, with no user name. The old reports describe weaknesses that are now fixed, or that need a server which does not exist yet.

Not checked: the content of older commits, the PNG icons, and whether the local branch is the same as the pushed branch. One point about commit data is in NOTE 7.

## Findings

### [NOTE] scripts/check-bundle.mjs:7 — SR-5 Secrets
**Code:** `const STATIC_DIR = join(ROOT, '.next', 'static');`
**Attack:** In 005 a developer puts a secret value into a prerendered page. It is written to the HTML under `.next/server/app`, which is not scanned. Also `npm run check` does not build first, so it can pass on old output. Anyone who opens the page can read the value.
**Fix:** Also scan `.next/server/app/**/*.html` and `*.rsc`. Run the build before the check.

### [NOTE] scripts/check-secrets.mjs:11 — SR-20 Secrets
**Code:** `{ name: 'Postgres address with a password', re: /postgres(ql)?:\/\/[^\s:@/]+:(?!password@)[^\s@[<]+@/ },`
**Attack:** A developer commits a database address whose password has `[` or `<` and is not percent-encoded. The check prints OK. A reader of the public repo gets database access. The check also reads only the current files, not old commits.
**Fix:** Exclude only the exact placeholder text, not every password with these characters. Turn on GitHub secret scanning and push protection before 005.

### [NOTE] public/sw.js:49-50 — SR-15 Access
**Code:** `caches.keys()` / `.then(keys => Promise.all(keys.map(k => caches.delete(k))))`
**Attack:** No data leak. After `logout`, the saved pages are gone and are saved again only at the next deploy. A user who signs out and goes to a ground with no signal cannot open the app. Nothing sends `logout` in M1.
**Fix:** In 005, save the pages again after clearing. 005 AC-57 already asks for this.

### [NOTE] components/teams/TeamList.tsx:73 — SR-16 Html
**Code:** `<strong>{t.name}</strong>`
**Attack:** This line is safe. The point is that no committed check stops a later `dangerouslySetInnerHTML`. If one is added for a name in 005, another user's text can run as script on a live page.
**Fix:** Add the grep from AC-58 to `npm run check`.

### [NOTE] next.config.mjs:9 — SR-14 Headers
**Code:** `"script-src 'self' 'unsafe-inline'",`
**Attack:** If an HTML injection bug appears later, CSP will not block the injected inline script. In 005 such a script can call the API as the signed-in user.
**Fix:** Acceptable for M1, because pages are static and no other person's text is shown. Look at it again in 005.

### [NOTE] lib/db/images.ts:125 — SR-13 Input
**Code:** `decoded = await deps.decode(file);`
**Attack:** A small file with very large pixel size passes the 10 MB cap and can crash the tab. Only the person who picks the file is affected.
**Fix:** Check the pixel size from the file header before decoding. The 005 upload route should also cap pixel size.

### [NOTE] .git/logs/HEAD:1 — Credentials (personal data in a public repo)
**Code:** `commit (initial)` entry, author name and email `[REDACTED]`
**Attack:** Commit author details are part of every pushed commit. Anyone can read the email address from the public repo and send spam or targeted mail to it.
**Fix:** If this is not wanted, set the GitHub no-reply address for new commits. Changing old commits needs a history rewrite, which the owner must decide.

## Verdict Rationale

There is no BLOCK and no WARN. The three earlier WARN findings are fixed in the current code. All requirements that apply to M1 are met. The notes are low-cost hardening, mostly to do before or during change 005, when a server, accounts and shared data are added. This verdict comes from reading the code. Test results must come from the verify run.
