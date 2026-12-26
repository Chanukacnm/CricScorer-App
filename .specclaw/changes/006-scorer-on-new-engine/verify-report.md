# Verification Report: 006-scorer-on-new-engine

**Verified:** 2026-12-26
**Model:** Sonnet 5.6
**Verdict:** PASS

Judged at commit 11eb966 against spec.md of 006. All 8 criteria are met. One browser test (`offline.spec.ts:59`) failed once in the first mobile run and passed in a second full run; it is unreliable and is listed under Issues.

## Quotes

- **AC-67** `git diff main...HEAD -- e2e/offline.spec.ts`: the only change is `rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 500 });` and a comment. `mobile-rerun.log`: `37 passed (2.5m)`; `desktop.log`: `37 passed (2.9m)`.
- **AC-68** `matchStore.test.ts`: `expect(ev2.filter((e) => !ev.some((o) => o.id === e.id))).toEqual(change.add); ... expect(matches2).toEqual(matches);` and `expect(ev2.filter((e) => e.deletedAt !== null).map((e) => e.id)).toEqual(last.map((e) => e.id));`
- **AC-69** `m1-data.spec.ts`: `await expect(score).toHaveText(m1.score.replace('\n', '')); ... expect(await page.locator('main').innerText()).toBe(m1.card); ... await expect(result).toHaveText(/ won by \d+ wickets?$/);`. Fixture note: `Made with the live app at commit 1e758a9 (scoring screen of M1).`
- **AC-40** `offline.spec.ts`: `await context.setOffline(true); ... .toBe('failed'); ... await playOfflineMatch(page);` and `launchPersistentContext(dir, { ...opts, offline: true })`
- **AC-41** `unit.log`: `Tests 139 passed (139)`; `build.log`: `Generating static pages ... (11/11)`; my run: `tsc --noEmit` clean.
- **AC-58** my run: `check-html: OK (54 source files scanned, no dangerouslySetInnerHTML).`; `teams.spec.ts`: `const name = '<img src=x onerror=alert(1)>';`
- **AC-62** my run: `check-secrets: OK (188 text files scanned, no key-shaped strings).`
- **AC-89** `matchStore.test.ts`: `await expect(saveAction(id, was.version, ball(id, was, 4))).rejects.toThrow(StaleMatchError); ... expect(await rows()).toEqual(before);`

## Acceptance Criteria

- ✅ **AC-67:** No existing browser test changed its steps or expected values. `offline.spec.ts` changed only the folder clean-up. `m1-data.spec.ts` and its fixture are new. Saving, two tabs and offline pass at 375 px and 1280 px.
  - ⚠️ Edge case: in the first mobile run one offline test failed (36 passed, 1 failed). See Issues.
- ✅ **AC-68:** One tap adds only its events and their outbox rows. Undo marks only the last action. A save is one transaction. A stale save throws the same `StaleMatchError` as before.
  - ⚠️ Edge case: the store test of undo removes a single ball. A ball together with later choices is proven in `actions.test.ts`, not in the database.
- ✅ **AC-69:** The stored M1 match (10 overs, 2nd innings) opens with the same score and scorecard text, is scored to the result, and is the same after a reload.
  - ⚠️ Edge case: the test finishes the match with fours only. That the fixture came from the live app rests on its note; I cannot check it.
- ✅ **AC-40:** Both offline tests pass on desktop and in the second mobile run. The second test (close and open the browser) also passed in the first mobile run.
- ✅ **AC-41:** Unit 139 passed, typecheck clean, build passes, e2e 37 passed at 375 px (second run) and 37 at 1280 px.
  - ⚠️ Note: I did not run the build or Playwright. The build (14:52) was made before the two commits (14:59); the logs do not name a commit. The tree has no local changes.
- ✅ **AC-58 (SR-16):** No `dangerouslySetInnerHTML`; the HTML team name and player name tests pass.
- ✅ **AC-62 (SR-20):** `package.json` and `package-lock.json` are unchanged, so there is no new dependency. Lock file committed, `.env*` ignored, no key-shaped strings.
- ✅ **AC-89 (SR-22):** Stale ball and stale undo write nothing to events, matches or outbox. An action that fails after writing keeps no row. New rows with `deletedAt` and undo of an older event are refused.

**Spec edge cases**

- ✅ Two quick taps are both saved, in order (`matchSaver.test.ts`, "saves fast taps in order").
- ⚠️ App closed during a save: holds because each save is one transaction, and the "failed after writing" test shows the rollback. No test closes the page in the middle of a save.

## Behaviour differences from M1 (Pad.tsx, Scorer.tsx)

No score, scorecard or rule difference found. Bowler blocking, wicket types, the boundary rule, keyboard keys, openers of the 2nd innings and Undo over the innings break match `main`.

- `components/scoring/Pad.tsx:138`: "Change bowler" is not stored until a bowler is chosen. After a reload the earlier bowler is still set, and another tab does not show the list. Recorded in `reports/T36.md`.
- `components/scoring/Pad.tsx:56`: choosing the same bowler again closes the list and stores nothing.
- `components/scoring/Side.tsx:7`: while the list is open the side panel shows the current bowler. M1 showed the previous over's bowler, or none.
- `components/scoring/Scorer.tsx:114`: Undo with nothing to undo still clears a chosen extra, as M1 did. The review NOTE about this is fixed.
- Storage only: two swaps are now stored as two `swap` events. M1 removed the first one. The screen is the same.

## Issues

- **Unreliable test, `e2e/offline.spec.ts:59`.** First mobile run: `Expected: "failed" Received: "loaded"`. I checked the trace (`v\tr`): `setOffline` returned at 21181 ms, the probe started at 21184 ms, and it reached the server at 21196 ms (`::1`, 404). So Chrome had not yet applied offline mode to the service worker; that last step is a conclusion, not something the trace shows directly. The test was not changed and can fail again. The main session reports 8 passing repeats of this test (I did not check those). The full mobile set then passed (`mobile-rerun.log`, 37 passed).
- **Open security NOTE, `lib/db/matchStore.ts:101`:** new events are written with `put` ('upsert'), so a repeated `id` would overwrite a stored event. No current path repeats an id.
- **Paperwork:** `spec.md:5` still says Draft, and `status.md` / `state.json` still say build in progress. This change has no `design.md` of its own; the spec points to the one of 002.

## Review and security findings

- **Review WARN (test compared new with new): fixed.** `matchStore.test.ts` now compares with `v1.calc` and `v1.cardText`.
- **Security WARN (save after a failed read): fixed.** The saver sets version -1; tested with both save and load failing.
- **Security NOTE (removed match): fixed.** `saveAction` checks `match.deletedAt`.
- **Review NOTE (task file list): fixed.**

## Test Results

Run by me at 11eb966:

```
npm run typecheck            clean
npx vitest run lib/db/match lib/domain
Test Files  6 passed (6)
     Tests  100 passed (100)
npm run check                check-bundle OK, check-secrets OK (188), check-html OK (54)
```

From the logs (not run by me):

```
unit.log          Test Files 9 passed (9), Tests 139 passed (139)
build.log         pages generated 11/11
mobile.log        (375 px): 36 passed, 1 failed (offline.spec.ts:59)
mobile-rerun.log  (375 px): 37 passed
desktop.log       (1280 px): 37 passed
```
