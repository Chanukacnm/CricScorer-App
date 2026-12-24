# Verification Report: 001-full-cricket-platform

**Verified:** 2026-12-24
**Model:** Sonnet 5.6
**Verdict:** PASS

Judged at commit 1c19a8b against spec.md of 001 (milestone M1 only). This replaces the report on 05af0fc, which was PARTIAL (AC-4, AC-5 and AC-40). The acceptance criteria lines in all five spec.md files are the same as at 05af0fc; only the NFR-7 wording changed.

## Quotes

- **AC-1** `repo.test.ts`: `reload(); expect(await get('teams', a.id)).toEqual(a); ... get('matchEvents', ev.id) ... get('tournaments', t.id)`. `shell.spec.ts`: `await page.reload(); await expect(score).toContainText(...)`.
- **AC-2** `legacy.test.ts`: `expect(summary(rebuilt)).toEqual(summary(original)); ... expect(storage.map.get(MIGRATED_KEY)).toBe(raw);`. `shell.spec.ts`: `an old half-played match shows the same score, scorecard and overs after the move (AC-2)`.
- **AC-3** `legacy.test.ts`: `await expectRejected('{"m": {not json');`. `shell.spec.ts`: `await expect(banner).toContainText('It was kept unchanged.');`.
- **AC-4** `teams.spec.ts`: `for (const bad of ['A', 'ABCDE']) { ... await expect(refused).toHaveCount(0); ... .fill(bad); ... await expect(refused).toBeVisible();`. `schemas.test.ts`: `'short name 1 letter'`, `'short name 5 letters'`. `schemas.ts`: `.regex(/^[A-Z]{2,4}$/, ...)`.
- **AC-5** `players.spec.ts`: `await page.reload(); // read every field back ... await expect(page.getByLabel(/Short name/)).toHaveValue('Arjun');`. `schemas.test.ts`: `'unknown role'`, `'unknown batting hand'`, `'unknown bowl style'`, `'jersey 1000'`.
- **AC-6** `teams.spec.ts`: remove from `Beta XI`, then `getByRole('link', { name: /Alpha XI/ })` still shows `Remove ${player} from squad`.
- **AC-7** `players.spec.ts`: `expect(media[0].width).toBeLessThanOrEqual(512); ... expect(media[0].bytes).toBeLessThanOrEqual(300 * 1024);`. `images.test.ts`: `returns a WebP of at most 512x512 and 300 KB`.
- **AC-8** `shell.spec.ts`: five `toBeVisible()` links, then `expect(await noSideScroll(page)).toBe(true);`.
- **AC-40** `offline.spec.ts`, restart test: `{ ...opts, offline: true }` ... `await page.goto('/teams'); ... toHaveURL(/\/team\?id=/)` ... `toHaveURL(/\/player\?id=/)` ... `await playOfflineMatch(page); await page.reload(); ... toContainText('Offline Otters won by 1 wicket'); ... '6/0 · 1.0 ov' ... '7/0 · 0.2 ov'`.
- **AC-41** my run: `Test Files 6 passed (6) / Tests 82 passed (82)`. Logs: `36 passed (2.2m)` twice.
- **AC-47** `check-bundle.mjs`: `const NAMES = ['service_role', 'SUPABASE_SERVICE_ROLE', 'sb_secret_', ...]`; my run: `check-bundle: OK (19 files in .next/static, no secret key or name).`
- **AC-56** `security-headers.spec.ts`: `expect(csp.get('default-src')).toEqual(["'self'"]); ... not.toContain('unsafe-eval'); ... toBe('nosniff')`.
- **AC-57** `sw.js`: `if (req.method !== 'GET') return; ... url.origin !== self.location.origin ... '/api/' ... req.headers.has('Authorization')`; `if (e.data !== 'logout') return;`.
- **AC-58** `package.json`: `"check": "... && node scripts/check-html.mjs"`; my run: `check-html: OK (47 source files scanned, no dangerouslySetInnerHTML).` `teams.spec.ts`: `const name = '<img src=x onerror=alert(1)>'; ... expect(dialogs).toEqual([]);`.
- **AC-59** `legacy.ts`: rows written with `create(...)` / `appendEvent(...)`, which call `validate()` with `lib/domain/schemas.ts`. `legacy.test.ts`: `rejects data the shared schema refuses, without a partial write`.
- **AC-62** `.gitignore`: `.env*`; `git ls-files package-lock.json` lists it; my run: `check-secrets: OK (117 text files scanned, no key-shaped strings).`

## Acceptance Criteria

- ✅ **AC-1:** A record of each kind can be read back after a reload — unit test covers all six kinds after closing the database; e2e covers match and ball, team, player and squad link across full page loads.
- ✅ **AC-2:** Legacy sample match gives the same score, scorecard and overs, key renamed — unit compares totals, balls per over, batting and bowling; e2e compares the three screens. Key rename is checked in unit and e2e.
- ✅ **AC-3:** Corrupt value leaves the key unchanged and shows a banner — unit checks key and empty database; the banner is checked in e2e.
- ✅ **AC-4:** Teams create, edit, archive, search; duplicate refused; short name 2–4 letters (e2e) — all checked. e2e now refuses 1 and 5 letters one at a time, clearing the message in between, and still refuses a digit. 2 and 3 letter names are saved by other e2e tests.
  - ⚠️ Edge case: no e2e saves a 4 letter short name. `ABCD` is typed with a duplicate name, so it is not stored.
- ✅ **AC-5:** Players create, edit, archive, search with all FR-5 fields; values outside allow-lists refused (unit + e2e) — e2e now reloads and reads back full name, short name, role, batting hand, bowling style and jersey; photo is covered by the AC-7 test. Unit tests refuse a wrong role, batting hand, bowling style and jersey.
- ✅ **AC-6:** Player in two teams shows in both; removing from one keeps the other — e2e does exactly this.
- ✅ **AC-7:** 4000×3000 JPEG stored within 512×512 and 300 KB; GIF and PDF refused — e2e reads the stored blob and decodes it; unit tests the resize function with a fake encoder.
  - ⚠️ Edge case: the e2e picture is made of flat shapes and compresses easily. The quality step-down for a large result is proven only with the fake encoder.
- ✅ **AC-8:** Five sections at 375 px and 1280 px with no sideways scroll — e2e checks both widths. I confirmed in a browser that the width check still fails on overflow even though `body` has `overflow-x: clip`.
  - ⚠️ Edge case: only `/` and `/matches` are measured, with no data. The screenshot is saved but not compared with anything.
- ✅ **AC-40:** Offline: every route opens and a full match can be created, scored and viewed, including after closing and reopening the browser context — the restart test now opens all pages, one `/team?id=` and one `/player?id=` page, then creates, scores and views a second match, all in the reopened offline context. Both widths passed.
  - ⚠️ Edge case: the restart test has no probe showing that the service worker cannot reach the network (the first test has one). I read Playwright 1.66.1: the context `offline` option is also applied to service workers, so I accept the test.
- ✅ **AC-41:** `npm test`, typecheck, build pass; e2e passes at 375 px and 1280 px — I ran unit tests (82/82) and typecheck. I did not run the build or Playwright. `.next/BUILD_ID` (23:36) is older than the commit (23:39), but no source, test or script file is newer than it. The supplied logs show 36/36 mobile and 36/36 desktop.
- ✅ **AC-47 (SR-5):** No service-role variable; bundle check fails on one — no use in the code. I ran the script on a planted fake file in a scratch folder: it exited 1.
  - ⚠️ Edge case: the check runs in `npm run check`, not as part of `npm run build`.
- ✅ **AC-56 (SR-14):** Test requests `/` and checks CSP and headers — every listed header is asserted, and no outside origin is in the policy.
- ✅ **AC-57 (SR-15):** `sw.js` skips non-GET, `/api/*`, `Authorization`, cross-origin; clears on `logout` — code has all four rules; e2e uses a test site that answers 200.
  - ⚠️ Edge case: the `/api/*` and non-GET rows of the test would pass even without those lines, because the worker stores only build files and icons.
  - ⚠️ Edge case: after `logout` the offline copy is not rebuilt until a new deploy. Nothing sends `logout` in M1. This is already written into 005 AC-57.
- ✅ **AC-58 (SR-16):** No `dangerouslySetInnerHTML`; HTML team name renders as text — the new `scripts/check-html.mjs` scans `app/`, `components/` and `lib/` as part of `npm run check`. It passes on the code, and it exited 1 when I planted the word in a scratch copy. e2e covers team and player names.
- ✅ **AC-59 (SR-17):** Legacy import uses the shared zod schemas; malformed data rejected — the old format is checked by a strict schema in `legacy.ts`, and every new row by the shared schemas, in one transaction.
- ✅ **AC-62 (SR-20):** Dependencies listed, lock file committed, `.env*` ignored, no key-shaped strings — `dexie`, `dexie-react-hooks`, `zod`, `fake-indexeddb`, `@playwright/test`, `jsdom` are all in `design.md`.
  - ⚠️ Edge case: `check-secrets.mjs` skips git-ignored files (`logs/`, `timeline.jsonl`). I searched them by hand and found nothing.

## Test Results

Unit (run by me, `npx vitest run`; `unit.log` shows the same):

```
Test Files  6 passed (6)
     Tests  82 passed (82)
```

`npm run check` (run by me; `check.log` shows the same): typecheck clean, `check-bundle: OK (19 files)`, `check-secrets: OK (117 text files)`, `check-html: OK (47 source files)`.

E2E, Playwright (not run by me; from the supplied logs `e2e-mobile.log` and `e2e-desktop.log`):

```
mobile  (375 px):  36 passed (2.2m)
desktop (1280 px): 36 passed (2.2m)
```

## Check of the other changes

- `components/Setup.tsx` now refuses team names outside 2–40 characters, player names outside 2–60 and more than 15 players. It uses the same schema rules and the same limit as the save (`MAX_XI`), so it weakens no criterion. The legacy import does not use this form. `e2e/match-form.spec.ts` checks each refusal and that 15 players and a 40 character name still start a match.
- `lib/domain/schemas.ts` only gives the limit 15 a name; the value is unchanged.
- `package.json` only adds the new script to `check`; no new dependency.
- Spec edits: only the NFR-7 line in 001–004. The two wording faults in the old report are fixed.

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

## Issues Found

No blocking issues. All five items in the report on 05af0fc are fixed. Small points still open, none needed for this verdict:

1. **Restart test has no network probe (AC-40)** — **Fix:** add the same uncached `fetch` check used in the first test of `e2e/offline.spec.ts`.
2. **Image and navigation tests are narrow (AC-7, AC-8)** — the test picture compresses easily, and only `/` and `/matches` are measured for sideways scroll, with no data. **Fix:** use a noisy picture; measure all five sections with data.
3. **Bundle check is not part of the build (AC-47)** — it runs only with `npm run check`. **Fix:** run `npm run check` before the PR and in any future CI.

## Summary

**Passed:** 16/16 criteria
**Failed:** 0/16 criteria
**Verdict:** PASS
