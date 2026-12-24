# Verification Report: 001-full-cricket-platform

**Verified:** 2026-12-24
**Model:** Sonnet 5.6
**Verdict:** PARTIAL

Judged at commit 05af0fc against spec.md of 001 (milestone M1 only). The three ❌ lines are gaps in what the tests prove. I found no wrong behaviour in the code for them.

## Quotes

- **AC-1** `repo.test.ts`: `reload(); expect(await get('teams', a.id)).toEqual(a); ... get('matchEvents', ev.id) ... get('tournaments', t.id)`. `shell.spec.ts`: `await page.reload(); await expect(score).toContainText(...)`.
- **AC-2** `legacy.test.ts`: `expect(summary(rebuilt)).toEqual(summary(original)); ... expect(storage.map.get(MIGRATED_KEY)).toBe(raw);`. `shell.spec.ts`: `an old half-played match shows the same score, scorecard and overs after the move (AC-2)`.
- **AC-3** `legacy.test.ts`: `await expectRejected('{"m": {not json');`. `shell.spec.ts`: `await expect(banner).toContainText('It was kept unchanged.');`.
- **AC-4** `teams.spec.ts`: `await page.getByLabel(/Short name/).fill('AB1'); ... getByText('Short name must be 2 to 4 capital letters')`. `schemas.ts`: `.regex(/^[A-Z]{2,4}$/, ...)`.
- **AC-5** `players.spec.ts`: `await page.getByLabel(/Short name/).fill('Arjun');` (never read back). `schemas.test.ts`: `'unknown role'`, `'unknown bowl style'`, `'jersey 1000'` (no batting hand case).
- **AC-6** `teams.spec.ts`: remove from `Beta XI`, then `getByRole('link', { name: /Alpha XI/ })` still shows `Remove ${player} from squad`.
- **AC-7** `players.spec.ts`: `expect(media[0].width).toBeLessThanOrEqual(512); ... expect(media[0].bytes).toBeLessThanOrEqual(300 * 1024);`. `images.test.ts`: `returns a WebP of at most 512x512 and 300 KB`.
- **AC-8** `shell.spec.ts`: five `toBeVisible()` links, then `expect(await noSideScroll(page)).toBe(true);`.
- **AC-40** `offline.spec.ts`, restart test: `await installOffline(online); await playOfflineMatch(online); await first.close(); const again = ... { ...opts, offline: true }`.
- **AC-41** my run: `Test Files 6 passed (6) / Tests 79 passed (79)`. Logs: `35 passed (2.0m)` twice.
- **AC-47** `check-bundle.mjs`: `const NAMES = ['service_role', 'SUPABASE_SERVICE_ROLE', 'sb_secret_', ...]`; my run: `check-bundle: OK (19 files in .next/static, no secret key or name).`
- **AC-56** `security-headers.spec.ts`: `expect(csp.get('default-src')).toEqual(["'self'"]); ... not.toContain('unsafe-eval'); ... toBe('nosniff')`.
- **AC-57** `sw.js`: `if (req.method !== 'GET') return; ... url.origin !== self.location.origin ... '/api/' ... req.headers.has('Authorization')`; `if (e.data !== 'logout') return;`.
- **AC-58** `teams.spec.ts`: `const name = '<img src=x onerror=alert(1)>'; ... expect(dialogs).toEqual([]);`. My grep of `app/ components/ lib/`: no match.
- **AC-59** `legacy.ts`: rows written with `create(...)` / `appendEvent(...)`, which call `validate()` with `lib/domain/schemas.ts`. `legacy.test.ts`: `rejects data the shared schema refuses, without a partial write`.
- **AC-62** `.gitignore`: `.env*`; `git ls-files package-lock.json` lists it; my run: `check-secrets: OK (114 text files scanned, no key-shaped strings).`

## Acceptance Criteria

- ✅ **AC-1:** A record of each kind can be read back after a reload — unit test covers all six kinds after closing the database; e2e covers match and ball, team, player and squad link across full page loads.
- ✅ **AC-2:** Legacy sample match gives the same score, scorecard and overs, key renamed — unit compares totals, balls per over, batting and bowling; e2e compares the three screens. Key rename is checked in unit and e2e.
- ✅ **AC-3:** Corrupt value leaves the key unchanged and shows a banner — unit checks key and empty database; the banner is checked in e2e.
- ❌ **AC-4:** Teams create, edit, archive, search, duplicate refused, short name 2–4 letters (e2e) — create, edit, archive, search and duplicate are checked. The length rule is not: the only bad value in e2e is `AB1` (3 characters, fails because of the digit). No e2e tries 1 or 5 letters, and no unit test tries 1 letter. The code (`^[A-Z]{2,4}$`) is correct.
- ❌ **AC-5:** Players create, edit, archive, search with all FR-5 fields; values outside allow-lists refused (unit + e2e) — two gaps. (a) The short display name is typed in e2e but never read back, so a form that drops it would still pass. (b) No unit test refuses a wrong batting hand (role, bowling style and jersey are covered). The code handles both correctly.
- ✅ **AC-6:** Player in two teams shows in both; removing from one keeps the other — e2e does exactly this.
- ✅ **AC-7:** 4000×3000 JPEG stored within 512×512 and 300 KB; GIF and PDF refused — e2e reads the stored blob and decodes it; unit tests the resize function with a fake encoder.
  - ⚠️ Edge case: the e2e picture is made of flat shapes and compresses easily. The quality step-down for a large result is proven only with the fake encoder.
- ✅ **AC-8:** Five sections at 375 px and 1280 px with no sideways scroll — e2e checks both widths. I confirmed in a browser that the width check still fails on overflow even though `body` has `overflow-x: clip`.
  - ⚠️ Edge case: only `/` and `/matches` are measured, with no data. The screenshot is saved but not compared with anything.
- ❌ **AC-40:** Offline: every route opens and a full match can be created, scored and viewed, including after closing and reopening the browser context — the first test proves this inside one context. The restart test creates and scores the match while **online**, then reopens offline and only opens pages and views it. Nothing creates or scores a match after the restart, and `/team?id=` and `/player?id=` are not opened after the restart.
- ✅ **AC-41:** `npm test`, typecheck, build pass; e2e passes at 375 px and 1280 px — I ran unit tests (79/79) and typecheck. I did not run the build or Playwright. `.next/BUILD_ID` (23:30) is newer than the last commit (23:26) and no source file is newer than it. The supplied logs show 35/35 mobile and 35/35 desktop.
- ✅ **AC-47 (SR-5):** No service-role variable; bundle check fails on one — no use in the code. I ran the script on a planted fake file in a scratch folder: it exited 1.
  - ⚠️ Edge case: the check runs in `npm run check`, not as part of `npm run build`.
- ✅ **AC-56 (SR-14):** Test requests `/` and checks CSP and headers — every listed header is asserted, and no outside origin is in the policy.
- ✅ **AC-57 (SR-15):** `sw.js` skips non-GET, `/api/*`, `Authorization`, cross-origin; clears on `logout` — code has all four rules; e2e uses a test site that answers 200.
  - ⚠️ Edge case: the `/api/*` and non-GET rows of the test would pass even without those lines, because the worker stores only build files and icons.
  - ⚠️ Edge case: after `logout` the offline copy is not rebuilt until a new deploy. Nothing sends `logout` in M1. This is already written into 005 AC-57.
- ✅ **AC-58 (SR-16):** No `dangerouslySetInnerHTML`; HTML team name renders as text — my grep found none; e2e covers team and player names.
  - ⚠️ Edge case: no script or test in the repo runs the grep, so a later use would not be caught.
- ✅ **AC-59 (SR-17):** Legacy import uses the shared zod schemas; malformed data rejected — the old format is checked by a strict schema in `legacy.ts`, and every new row by the shared schemas, in one transaction.
- ✅ **AC-62 (SR-20):** Dependencies listed, lock file committed, `.env*` ignored, no key-shaped strings — `dexie`, `dexie-react-hooks`, `zod`, `fake-indexeddb`, `@playwright/test`, `jsdom` are all in `design.md`.
  - ⚠️ Edge case: `check-secrets.mjs` skips git-ignored files (`logs/`, `timeline.jsonl`). I searched them by hand and found nothing.

## Test Results

Unit (run by me, `npx vitest run`):

```
Test Files  6 passed (6)
     Tests  79 passed (79)
```

`npm run check` (run by me): typecheck clean, `check-bundle: OK (19 files)`, `check-secrets: OK (114 text files)`.

E2E, Playwright (not run by me; from the supplied logs `e2e-mobile.log` and `e2e-desktop.log`, retries off):

```
mobile  (375 px):  35 passed (2.0m)
desktop (1280 px): 35 passed (2.0m)
```

## Check of the split (20beb69 against 001–005)

No criterion, functional requirement or edge case was dropped or weakened. Every bullet line of the old spec is present word for word in one of the five specs, except these, which are accounted for:

| Old | Now |
|---|---|
| AC-1 "unit test ... and e2e" | 001 limits e2e to screens that exist in M1; the tournament e2e is "AC-1 (tournament part)" in 003 |
| AC-42 (deploy each milestone) | One AC-42 in each of 002–005; 005 also covers the deploy of M5 |
| AC-56 Supabase origins | 005 "AC-56 (SR-14, Supabase part)" |
| AC-57 signed-in e2e | 005 "AC-57 (SR-15, sign-in part)" |
| AC-59 sync path | 005 "AC-59 (SR-17, sync part)" |

AC-30 moved from the M3 group to 005; it already said it was an M5 test. `security-requirements.md` in 005 is the same as in 001 apart from its header.

Two small wording faults, neither loses a requirement: NFR-7 in 001 still says "every SR is an acceptance criterion below", but most SRs are now only in 005; NFR-7 in 002–004 names a `security-requirements.md` that is not in those folders.

## Issues Found

1. **Restart test does not score offline (AC-40)** — the match is made online before the restart. **Fix:** in the second test of `e2e/offline.spec.ts`, call `playOfflineMatch` again in the reopened offline context (with other team names), and open one `/team?id=` and one `/player?id=` page there.
2. **Short-name length not tested (AC-4)** — **Fix:** in `e2e/teams.spec.ts`, also refuse `A` and `ABCDE`.
3. **Short display name and batting hand not proven (AC-5)** — **Fix:** assert `toHaveValue('Arjun')` after save and reload in `e2e/players.spec.ts`; add an `'unknown bat hand'` row in `lib/domain/schemas.test.ts`.
4. **No committed grep check (AC-58, not blocking)** — changes 002–005 repeat this criterion. **Fix:** add the search to a script run by `npm run check`.
5. **New match form and schema limits differ (not an M1 criterion)** — `components/Setup.tsx` accepts 1-letter player names, more than 15 players and team names over 40 characters. The save then fails with raw schema text such as `Invalid players row: fullName: ...`. The old app allowed these. **Fix:** check the same limits in the form with plain messages.

## Summary

**Passed:** 13/16 criteria
**Failed:** 3/16 criteria (AC-4, AC-5, AC-40 — test gaps)
**Verdict:** PARTIAL
