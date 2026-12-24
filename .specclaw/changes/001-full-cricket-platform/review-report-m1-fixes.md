# Re-review Report: 001-full-cricket-platform (milestone M1, fixes)

**Reviewed:** 2026-12-24
**Model:** Claude Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

Scope: `git diff 8c2cda0` and the untracked files (uncommitted work included).

## What I ran

- `npx vitest run`: 76 of 76 passed. `npx tsc --noEmit`: no errors.
- `node scripts/check-secrets.mjs` and `node scripts/check-bundle.mjs` (on the existing `.next`): both OK.
- Three throwaway tests on a copy of `lib/` in the session scratchpad. No source file was changed.
- I did not run Playwright, a build or a server. Statements about e2e tests come from reading the code.

## Status of earlier findings

| ID | Status | Evidence |
|----|--------|----------|
| B1 team names | FIXED | `lib/db/legacy.ts:266`, `:270-281` reuses teams and squad players. `components/Setup.tsx:30` refuses equal names. |
| B2 one transaction | FIXED | `lib/db/legacy.ts:520-535`. Test in `lib/db/legacy.test.ts` throws after the undos and checks that nothing changed. |
| B3 invented toss | FIXED | `lib/db/legacy.ts:287`. |
| W1 newer old-app value | FIXED | `lib/db/legacy.ts:308-318`, `:332`. It adds one new problem, see F2. |
| W2 old match not openable | FIXED | `lib/db/legacy.ts:61-67`, `:337`; `components/nav/Startup.tsx:26`, `:32-36`. |
| W3 save queue, two tabs | PARTLY | Version check at `lib/db/legacy.ts:523`. A click during `reload()` still passes it, see F1. |
| W4 unsaved ball | FIXED | `components/scoring/Scorer.tsx:45-50` and the "Saving" label. |
| W5 duplicate players | FIXED | `lib/db/legacy.ts:276-278`. Player names match with exact letter case, team names do not. |
| W6 storage blocked | FIXED | `components/nav/Startup.tsx:20`, `app/error.tsx`. |
| W7 old caches | FIXED | `next.config.mjs` build id, `public/sw.js:4-6`, `:17`. The built bundle holds one id value. |
| W8 test gaps | FIXED | `e2e/saving.spec.ts`, `e2e/sw-rules.spec.ts`, `e2e/offline.spec.ts`, new tests in `lib/db/legacy.test.ts`. See F3. |
| N1 `addToSquad` | FIXED | `lib/db/repo.ts:215-219`, `components/teams/Squad.tsx:38-39`. |
| N2 check outside transaction | FIXED | `lib/db/legacy.ts:329-330`. |
| N3 banner text | FIXED | `components/nav/Startup.tsx:30-31`. |
| N4 offline after `logout` | OPEN | `public/sw.js:40-47` deletes all caches. Nothing builds them again until the next deploy. |
| N5 "works offline" label | PARTLY | A failed install is now logged (`components/OfflineStatus.tsx:24-26`). After a failed update, `ready` still resolves with the old worker and the label says ready. |
| N6 Change bowler | FIXED | A random test with change bowler, swap and undo (891 actions) found no difference between screen state and stored state. |
| Security WARN 1 (secret patterns) | FIXED | `scripts/check-secrets.mjs:10-11`, `scripts/check-bundle.mjs:10`. |
| Security WARN 2 (cache allow-list) | FIXED | `public/sw.js:68-86`. Only `/_next/static/` is written at run time. |
| Security WARN 3 (test cannot fail) | FIXED | `e2e/sw-rules.spec.ts` uses a site that answers 200 to `/api`, `/private` and another origin. |

## New findings

### [BLOCK] F1. components/scoring/Scorer.tsx:55 and :85 - A click during reload overwrites the other tab's ball
**Code:** `batch.current++;` runs before `const fresh = await loadLegacyMatch(matchId);`.

**Scenario (confirmed with a copy of the queue logic against the real `syncLegacyMatch`):**
1. Tab A saves a 4.
2. Tab B (old screen) taps 1. The save is refused and `reload()` starts.
3. Before the read ends, the user taps 2 in tab B.
4. This tap gets the new `batch` number. Its state is built on the old screen. It runs after `reload()`, so `version.current` is already the new version, and the check passes.
5. Result: the database holds tab B's `1, 2`. Tab A's 4 is removed. Tab B's screen shows only the 4, and it stays so, because `stored.version <= version.current`.

A failed save for another reason (storage full) has the same gap: the failed action comes back with the next tap, and the screen does not show it.

The time window is short (one database read). The result is silent data loss.

**Fix:** Move `batch.current++` to after the read, directly before `commit(...)`. Then taps made during the reload are dropped. Add a test.

### [WARN] F2. lib/db/legacy.ts:310 - A second copy of the same match
**Code:** `return v?.raw === raw ? v.matchId : null;`

The old app saved the whole screen state (`m`, `x`, `wk`, `tab`, `draft`, `err`), not only the match.

**Scenario (confirmed):** An old tab stays open after the deploy. The user only taps the "Scorecard" tab there. The next load of the new app imports the match again. Matches now shows two equal matches. Player figures will count twice in M4.

**Fix:** Store and compare the parsed match `m` (as `canon(m)`), not the raw text. Add this case to the test.

### [NOTE] F3. e2e/offline.spec.ts:58-59 - The offline proof no longer reaches the worker
`sw.js` no longer handles `/not-cached-probe`, so this fetch goes directly from the page. It does not prove that the worker's own requests are offline, as the comment says. If they are not, the page checks pass with a broken precache. I could not run Playwright to check this.
**Fix:** Also open an unknown page address offline and expect the saved Home page.

### [NOTE] F4. e2e/shell.spec.ts:139-151 - `app/error.tsx` is only weakly tested
The alert comes from the `Startup` banner. Only the navigation check depends on `error.tsx`, and it can run before the page query fails.
**Fix:** On `/` and `/teams`, expect the heading "This page cannot be shown".

### [NOTE] F5. components/scoring/Scorer.tsx:40 - Renames are not shown in an open scorer
The version counts only match events. A team or player renamed in another tab gives the same version, so the open scorer keeps the old name until reload. Before this change it updated.

### [NOTE] F6. public/sw.js:15-23 - A changed worker file can write into the live cache
If `sw.js` itself changes in a release, the browser can update the old registration `?v=<old>`. That install writes new pages into the cache that is in use. If it then fails on the build files, the saved pages and files do not agree.

### [NOTE] F7. public/sw.js:11 - Some font files are not saved at install
Only files named in the page HTML are saved. Font subsets named only in the CSS (for example letters with accents) are missing on the first offline use. The browser shows a fallback font.

## Verdict rationale

The three earlier BLOCK findings are fixed and tested. The service worker rules are now much tighter. One gap remains in the two-tab fix: a tap during `reload()` can remove another tab's ball without a message. It needs a one-line move and a test. F2 should also be fixed before release.

## Second check (2026-12-24, fixes for F1, F2, F3, F6)

The verdict at the top is the current one. The findings and rationale above describe the first check.

`npx vitest run`: 79 of 79 passed. `npx tsc --noEmit`: no errors. I did not run Playwright, a build or a server, so the e2e changes are checked by reading only.

| ID | Status | Evidence |
|----|--------|----------|
| F1 and W3 | FIXED | `lib/db/matchSaver.ts`: after a failed save, the read happens first; then version, `batch` and screen change with no `await` between them. Taps made during the read are dropped. `accept()` changes the version in the same effect that changes `cur`, so an old screen always goes with an old version and is refused. The new test in `lib/db/matchSaver.test.ts` taps during the read, so the old order would fail it. |
| F2 | FIXED | `migrateLegacy` in `lib/db/legacy.ts` compares the parsed match. The test changes only the tab and expects the same match id. |
| F3 | FIXED | `e2e/offline.spec.ts:59` uses a `/_next/static/` path, which the worker handles. If the worker is online, the server answers 404 and the check fails. |
| F6 | FIXED | `public/sw.js` stores the DONE marker last and skips the precache when it is there. `e2e/sw-rules.spec.ts` changes `sw.js` after the site changed, and expects the old saved pages. |

F4, F5, F7, N4 and N5 are left open on purpose.

### [NOTE] F8. components/scoring/Scorer.tsx:35-42 - A failed save after leaving the page shows no message
If the user taps a ball, leaves the match page inside the app before the save ends, and the save fails, `onFailed` updates a screen that is gone. Only `console.error` records it. `beforeunload` does not run for navigation inside the app. The time window is very short.

No BLOCK or WARN is open.
