# Security Report: 001-full-cricket-platform (milestone M1, tasks T1-T9)

**Reviewed:** 2026-12-22
**Model:** Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

Code read only. No tests, build or scripts were run. Test results in `reports/T1.md` to `T9.md` were not re-checked by running them.

## Threat Model

- **Assets:** teams, players (names, photos), matches and ball events on the device (integrity of scores), the old `cricscorer.v1` save, future secrets (none exist in M1).
- **Entry points:** forms (team, player, squad, match setup), image upload to IndexedDB, legacy `localStorage` import, `?id=` query values, service worker fetch and message handlers, repo check scripts.
- **Trust boundaries:** browser storage into the app; service worker cache; build output and repo to the public. M1 has no server code, no accounts and no data shared between users.

## Summary

8 findings: 0 BLOCK, 3 WARN, 5 NOTE. No security requirement that applies to M1 is unmet. One non-security defect is listed at the end and is not counted in the verdict.

## Requirements

| SR | Status | Evidence |
|----|--------|----------|
| SR-1 | not applicable in M1 | No Supabase schema or migrations (Wave 5). |
| SR-2 | not applicable in M1 | No server writes. `ownerId` is null on create (`lib/db/repo.ts:126`). |
| SR-3 | not applicable in M1 | No public read path. `shareId` is null (`lib/db/legacy.ts:270`). |
| SR-4 | not applicable in M1 | No share links. |
| SR-5 | met | No secret or env key is read in M1 code. Bundle check at `scripts/check-bundle.mjs:36-53`. See WARN 1 for its limits. |
| SR-6 | not applicable in M1 | No sync endpoint. M5 must override the `ownerId` that the schemas accept (`lib/domain/schemas.ts:55`). |
| SR-7 | not applicable in M1 | No endpoint. Schemas for reuse are at `lib/domain/schemas.ts:66-213`. |
| SR-8 | not applicable in M1 | No server updates or deletes. |
| SR-9 | not applicable in M1 | No sign-in or callback. |
| SR-10 | not applicable in M1 | No sign-in. |
| SR-11 | not applicable in M1 | No sessions or cookies. The Sign in button is disabled (`components/nav/Header.tsx:12`). |
| SR-12 | not applicable in M1 | No invites. |
| SR-13 | not applicable in M1 | No Storage buckets. The device-side part holds: magic bytes and 10 MB cap (`lib/db/images.ts:24-45`), re-encode to WebP or JPEG (`lib/db/images.ts:121-145`). |
| SR-14 | met | `next.config.mjs:7-29` and `:36` set CSP (`default-src 'self'`, no `unsafe-eval`, `frame-ancestors 'none'`), nosniff, Referrer-Policy and HSTS on all routes. Test at `e2e/security-headers.spec.ts:12-37`. Supabase origins are due in M5. |
| SR-15 | met for M1 | `public/sw.js:53-57` skips non-GET, cross-origin, `/api` and `Authorization`. `:36-43` clears caches on `logout`. All same-origin pages are static in M1. The authenticated API test is due in M5. See WARN 2 and WARN 3. |
| SR-16 | met | No `dangerouslySetInnerHTML` in any `app/`, `components/` or `lib/` file read for this review. Names render as React text (`components/teams/TeamList.tsx:73-75`). Test at `e2e/teams.spec.ts:72-86`. |
| SR-17 | met | Strict legacy schema (`lib/db/legacy.ts:47-112`, `:226-230`), shared schema check on every row (`lib/db/repo.ts:107-111`), one transaction (`lib/db/legacy.ts:297-308`). |
| SR-18 | not applicable in M1 | No Realtime or public payloads. |
| SR-19 | not applicable in M1 | No API or sync routes. |
| SR-20 | met | Reasons at `design.md:138`. `package-lock.json` exists and matches `package.json`. `.gitignore:10` ignores `.env*`. No key-shaped string seen in the task reports. Whether the lockfile is committed could not be checked (no git access). |

## Findings

### [WARN] scripts/check-secrets.mjs:6-10 and scripts/check-bundle.mjs:10 — SR-5 Secrets
**Code:** `{ name: 'JWT', re: /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}/ },` and `const NAMES = ['service_role', 'SUPABASE_SERVICE_ROLE'];`
**Attack:** In M5 a developer pastes a new-style Supabase secret key (prefix `sb_secret_`) into a client module or a task report. It is not a JWT, so both checks print OK. Anyone who reads the bundle or the repo can then read and change every row, bypassing RLS.
**Fix:** Add an `sb_secret_[A-Za-z0-9_-]{10,}` pattern to both scripts, and a `postgres://user:password@` pattern to `check-secrets.mjs`. Do this before M5 starts.

### [WARN] public/sw.js:76-77 — SR-15 Access
**Code:** `e.respondWith(fetch(req).then(res => put(req, res)).catch(() => caches.match(req)));`
**Attack:** SR-15 allows only static assets and app-shell pages to be cached. This line caches every other same-origin `200` GET, with its full query string. Nothing private exists in M1. If M5 adds any per-user GET outside `/api/` (for example under `/auth/` as a fetch, or a `?token=` request), it stays in Cache Storage, and the next user of a shared device can read it if logout did not run. A service worker also cannot see the session cookie, so only path rules protect such a request.
**Fix:** Use an allow-list: `/_next/static/`, the `PRECACHE` paths and known public files. Let all other requests go to the network without `respondWith`. Also skip responses marked `Cache-Control: no-store` or `private`.

### [WARN] e2e/offline.spec.ts:126 and :141-142 — SR-15 test cannot fail
**Code:** `await page.evaluate(() => fetch('/api/sync').catch(() => null));`
**Attack:** `/api/sync` returns 404 and `put` stores only `res.ok` responses (`public/sw.js:46`). So the "no `/api/` in cache" check passes even if the `/api` rule at `public/sw.js:56` is removed. A later change can then cache authenticated API data with a green test run. The cross-origin check at line 142 also passes trivially, because the test makes no cross-origin request.
**Fix:** In M5 (T32), request an `/api` route that returns 200 and assert it is not cached. Until then, unit test the `fetch` handler with a mocked 200 `/api/x` request.

### [NOTE] next.config.mjs:9 — SR-14 Headers
**Code:** `"script-src 'self' 'unsafe-inline'",`
**Attack:** If an HTML injection bug appears later, CSP will not stop an injected inline script. In M5 such a script could call `/api/*` with the user's cookies, even though the cookies are `httpOnly`.
**Judgement:** Acceptable for M1. Pages are prerendered for offline use, React escapes all user text, no server renders user data, no third-party script origin is allowed, and `connect-src 'self'` is set. It does not break SR-14.
**Fix:** Keep the no-`dangerouslySetInnerHTML` rule as an automated check. Re-assess in M5, when other people's text is shown on public live pages.

### [NOTE] next.config.mjs:28 — SR-14 Headers (HSTS)
**Code:** `{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },`
**Attack:** No attack. On a `*.vercel.app` host, `includeSubDomains` covers only names under this app's own host, and `preload` has no effect for a subdomain you cannot submit (the `.app` TLD is already HTTPS-only in browsers). The risk is operational: if the same config later serves your own apex domain, `includeSubDomains` forces HTTPS on every subdomain for two years.
**Fix:** Keep it, or remove `preload` until a custom domain is chosen on purpose.

### [NOTE] lib/db/images.ts:125 — SR-13 Input
**Code:** `decoded = await deps.decode(file);`
**Attack:** A small file with very large pixel dimensions passes the 10 MB cap and can crash the tab of the person who picks it. Only that user is affected.
**Fix:** Check the dimensions from the image header before decoding, or accept the risk for M1. The M5 upload route should cap pixel dimensions.

### [NOTE] app/page.tsx:28 and app/match/page.tsx:24-25 — SR-16 URL encoding
**Code:** `<Link className="mcard" href={`/match?id=${m.id}`}>`
**Attack:** None today, because ids are UUIDs made by the app and checked on write. After M5 pull, a row written to IndexedDB without this check could add extra query parameters.
**Fix:** Use `encodeURIComponent`, as `components/teams/TeamList.tsx:67` does.

### [NOTE] scripts/check-bundle.mjs:7 — SR-5 Config
**Code:** `const STATIC_DIR = join(ROOT, '.next', 'static');`
**Attack:** A secret written into a prerendered page is in the HTML under `.next/server/app`, which is not scanned. Also `npm run check` does not build first, so it can pass on old build output.
**Fix:** Also scan `.next/server/app/**/*.html` and `*.rsc`, and run the build before the check.

## Outside security scope (not counted in the verdict)

This is a functional defect found while reading the M1 code. It should be fixed before M1 is deployed.

- **Code:** `lib/db/repo.ts:134` `if (table === 'teams') await assertUniqueTeamName(db, row as Team);`
- **Cause:** `saveLegacyMatch` and `migrateLegacy` create two new team rows each time through `create('teams', ...)` (`lib/db/legacy.ts:252`).
- **Failure 1:** "Load sample match" works once. The second time it fails with `You already have an active team named "Harbour Hawks"`. The same happens for a second new match with the default names "Team 1" and "Team 2", or for any returning team.
- **Failure 2:** The old setup form allowed both teams to have the same name (`components/Setup.tsx:29-33`). Such a saved match can never be moved; the error banner shows on every load.
- **Test gap:** No M1 e2e test read for this review creates two matches with the same team names in one browser context.

## Verdict Rationale

There is no BLOCK. M1 has no server, account or shared data, so no one can read or change another person's data through the reviewed code. All security requirements that apply to M1 are met. The three WARN items are weaknesses in the secret checks, the service worker cache rule and its test. They need M5 conditions before they can cause harm, and should be closed before or during M5. The team-name defect above is not a security issue, but it breaks match creation and should be fixed before release.
