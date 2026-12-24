# Code Review Report: 001-full-cricket-platform (milestone M1, Wave 1, T1-T9)

**Reviewed:** 2026-12-22
**Model:** Claude Sonnet 5.6
**Verdict:** CHANGES_REQUESTED

## Summary

3 BLOCK, 8 WARN, 6 NOTE.

What I ran:
- `npx vitest run`: 65 of 65 passed.
- `npx tsc --noEmit`: no errors.
- `node scripts/check-secrets.mjs`: passed.
- A grep for `dangerouslySetInnerHTML` in `app/`, `components/`, `lib/`: no match.
- Five throwaway tests (P1-P5), kept in the session scratchpad. No source file was changed.

I did not run `npm run build`, Playwright, `check-bundle` or a server, as instructed. Statements about e2e tests come from reading the test code.

## Acceptance criteria

| AC | Result | Evidence and test | Gap |
|----|--------|-------------------|-----|
| AC-1 | PARTIAL | `lib/db/repo.ts:120-140`, `:224-248`. `repo.test.ts:92` reads all six kinds after `closeDb`. `shell.spec.ts:51` reloads after a scored ball. | No tournament e2e, because there is no tournament screen until M3. The M1 part is met. |
| AC-2 | PARTIAL | `lib/db/legacy.ts:281-311`. `legacy.test.ts:47` and `:74` compare `calc()` output, crease, config and result, and check the key rename. The unit half is well proved. | `shell.spec.ts:85` uses a match with no balls. It checks only the team names on Home and the key. It does not prove the score, scorecard or overs view. |
| AC-3 | MET | `legacy.ts:223-236`, `components/nav/Startup.tsx:15-22`. `legacy.test.ts:106-127`, `shell.spec.ts:92`. | |
| AC-4 | MET | `repo.ts:98-105`, `components/teams/TeamForm.tsx`. `teams.spec.ts:14`, `:27`, `:43`; `repo.test.ts:233`. | The e2e search test checks only a search with no result. The unique-name rule breaks match creation (finding B1). |
| AC-5 | MET | `lib/domain/schemas.ts` (`playerSchema`), `components/players/PlayerForm.tsx`. `schemas.test.ts` rejects bad role, bowl style and jersey; `players.spec.ts:62`, `:89`, `:101`, `:113`. | |
| AC-6 | MET | `repo.ts:212-217`. `teams.spec.ts:51`; `repo.test.ts:175`. | |
| AC-7 | MET | `lib/db/images.ts:24` (`detectImageType`), `:35` (`validateImageFile`), `:121` (`processImage`). `images.test.ts`; `players.spec.ts:148`, `:178`. | The unit test uses a fake encoder. The e2e test is the one that proves real output size. |
| AC-8 | MET | `components/nav/AppNav.tsx`, `app/globals.css`. `shell.spec.ts:37` runs at 375 and 1280 px and checks side scroll. | The screenshot is saved but not compared. |
| AC-11 | PARTIAL | `lib/domain/scoring.ts` moved; `scoring.test.ts` passes. | "Player ids" is M2 work (T10). |
| AC-40 | PARTIAL | `public/sw.js:6-20`, `:61-68`. `offline.spec.ts:53`, `:97`. | The test scores one ball, not a full match. `/team` and `/player` are never opened offline. No team or player is created offline. The reopen test does not check saved data. A second match with the default names fails (B1). |
| AC-41 | PARTIAL | `npm test` and typecheck pass (run by me). | Build and Playwright are only claimed in `reports/T9.md`. I did not run them. |
| AC-42 | NOT MET | No deployment yet. `reports/T9.md` leaves it to the dispatcher after verify and PR. | Expected at this stage. It must be done before M2 starts. |
| AC-47 | MET | `scripts/check-bundle.mjs`; no `SERVICE_ROLE` use in app code. | Checked by reading. The script was not run by me. |
| AC-56 | MET | `next.config.mjs:7-29`. `security-headers.spec.ts` checks `/` and `/match`. | Supabase origins are M5 (T32). |
| AC-57 | PARTIAL | `public/sw.js:36-43`, `:52-58`. `offline.spec.ts:123`. | The `/api/` check proves nothing: `/api/sync` returns 404, and `put` never stores a non-OK response. The cross-origin check is also empty, because no cross-origin request is made. `Authorization` and `logout` are proved. The sign-in part is M5. |
| AC-58 | MET | My grep found nothing. `teams.spec.ts:72`, `players.spec.ts:201`. | There is no committed grep check. |
| AC-59 | PARTIAL | `legacy.ts:47-117` plus `repo.ts` validation with shared schemas. `legacy.test.ts:97-127`. | The sync path and `/api/sync` are M5. The M1 part is met. |
| AC-62 | MET | `design.md` "Dependencies", `package-lock.json` in the diff, `.gitignore` has `.env*`, `check-secrets.mjs` passed. | |

## Findings

### [BLOCK] B1. lib/db/legacy.ts:252 - Correctness
`const team = await create('teams', { name: t.name, ... })` always creates a new team. `create` calls `assertUniqueTeamName` (`repo.ts:134`).

**Scenario (confirmed, P1):** Tap "Load sample match" two times. The second one fails with `DuplicateTeamNameError: You already have an active team named "Harbour Hawks"`. The same happens for:
- a second new match with the default names "Team 1" and "Team 2";
- the same two clubs playing again;
- a match between teams already made on the Teams page.

The Teams page and the match form cannot be used together. The old app allowed all of this. No e2e test creates two matches with the same names in one browser.

**Fix:** In `insertLegacy`, reuse an active team with the same name, and reuse its squad players by name. Create only what is missing. Also handle both sides having the same name with a clear form message. Add a test that saves the same config two times.

### [BLOCK] B2. lib/db/legacy.ts:459-471 - Data loss
`syncLegacyMatch` is not in one transaction. It reads, then calls `undoLastEvent` and `appendEvent` one by one, then `update`. Each is a separate commit.

**Scenario A (confirmed, P2):** A migrated match has no balls and no toss. The scorer taps "Swap strike". The plan differs at event 0, so all stored events are undone first. If the tab closes or an append fails here, 0 events remain. The match then fails for ever with "cannot tell which team bats first (no events and no toss)". The live query can also read this middle state and unmount the scorer for a moment.

**Scenario B (confirmed, P3):** The last ball of innings 1 is saved, but the tab closes before the innings 2 opener events. On reload, innings 1 is still open with 6 of 6 legal balls used, and the app asks for the next bowler. The user can score a ball beyond the overs limit.

**Scenario C:** An append fails after some undos (for example, storage full). The screen says "The last action could not be saved", but part of the change is already saved.

The time window is small, but the result is wrong or unreadable data.

**Fix:** Wrap the whole body in `getDb().transaction('rw', MATCH_TABLES(), ...)`, the same way as `saveLegacyMatch`. Add a test that throws in the middle and checks that nothing changed.

### [BLOCK] B3. lib/db/legacy.ts:265 and :444 - Wrong data
`tossWinner: withToss ? teamId[m.cfg.first] : null, tossDecision: withToss ? 'bat' : null`

**Scenario:** The user picks only "Batting first". In the real game the other team won the toss and chose to bowl. The stored record says the batting team won the toss and chose to bat. This is true for every new match and every sample match. M2 shows the toss line on the scorecard (AC-10), and M5 uploads it. This data cannot be corrected later, because nothing marks it as invented.

The stated reason does not hold: `planEvents` already writes `batter_in` events for a match with no balls, so the first batting team is known.

**Fix:** Store `null` for both fields. This needs B2 to be fixed, so that the "no events" middle state cannot be seen.

### [WARN] W1. lib/db/legacy.ts:286-290 - Data loss
If the `meta` flag exists, the current `cricscorer.v1` value is renamed without being read or imported.

**Scenario (confirmed, P4):** A tab with the old app stays open during the deploy. The new app moves the data. The user keeps scoring in the old tab, which writes `cricscorer.v1` again. On the next load, the newer balls are moved to `cricscorer.v1.migrated` and never appear. There is no message. A Vercel rollback and re-deploy does the same. It also overwrites the first backup.

**Fix:** Store the raw value (or its hash) in `meta`. Only rename silently when it is the same. If it differs, import it or show a banner.

### [WARN] W2. lib/db/legacy.ts:47-54, :59-66 - Existing data cannot be opened
The old form had no limit on name length or player count. The new schemas refuse a 1-character player or team name, a team name over 40 characters, more than 15 players, and two teams with the same name.

**Scenario:** A user with a 16-player match opens the new version. The banner says the match was kept, but no screen can show it. The old screen is gone.

**Fix:** Accept what the old app accepted during the move, or give a way to view or copy the old scorecard.

### [WARN] W3. components/scoring/Scorer.tsx:35-39, :54-61 - Save queue and multiple tabs
An update that arrives while `pending > 0` is kept in `latest` but is not applied when `pending` returns to 0. Each save writes the full state of this tab, and undoes any stored event that this tab does not have.

**Scenario A:** Two tabs show the same match. Tab A saves a ball while tab B is saving. Tab B ignores the update, and its save removes tab A's ball without a message.

**Scenario B:** Save 1 fails and save 2 is already queued. The screen goes back to the old state and shows "could not be saved". Save 2 then stores both actions. The screen is right only if the live query reports again later.

**Fix:** After the last pending save, set the screen from the database again. Inside the save transaction (B2), compare the match `rev` or the last event `seq` with the value this tab started from, and refuse a stale write.

### [WARN] W4. components/scoring/Scorer.tsx:52-56 - Ball shown before it is saved
There is no pending indicator and no `beforeunload` warning.

**Scenario:** The user scores the last ball and closes the app at once. The ball is lost with no message. `reports/T9.md` records this and moves it to T10. It ships in M1.

### [WARN] W5. lib/db/legacy.ts:256 - Duplicate players
Every new match creates a new player for each name.

**Scenario:** Ten matches add about 220 rows such as "Batter 1" to the Players page and to the squad picker. Career stats in M4 will be split over many rows. Fix together with B1.

### [WARN] W6. app/page.tsx:17-19, lib/db/schema.ts:101-119 - No message when IndexedDB is not usable
`StorageUnavailableError` is thrown, but no screen catches it. `openDb()` is never called. `Startup` does not touch the database when there is no old key.

**Scenario:** A browser blocks IndexedDB. Home, Teams or Players fails inside `useLiveQuery` and shows the general Next.js error page, or stays on "Loading". The spec edge case asks for a clear error.

**Fix:** Call `openDb()` in `Startup` and show its message.

### [WARN] W7. public/sw.js:3 - Old caches after a deploy
The cache name is fixed. `sw.js` does not change between deploys, so there is no new install and no new precache. `design.md` asks for a version change in each release.

**Scenario:** A new version is deployed. The user opens only `/` and then goes offline. `/match` is still the old build, while `/` is new. Old build files are never deleted, so the cache grows. After M2 changes the event format, the old cached `/match` cannot read new events.

**Fix:** Put the build id in the cache name at build time.

### [WARN] W8. e2e tests - Test quality
No test covers two matches with the same team names (B1), a stopped save (B2), a second tab (W3), or offline `/team` and `/player`. See also the AC-2, AC-40 and AC-57 rows.

### [NOTE] N1. lib/db/repo.ts:212-217 - `addToSquad` checks and writes in separate transactions
Two fast taps can create two links. The player shows twice, and "Remove" removes only one. `components/teams/Squad.tsx` quick add also does not disable its button, so it can create two players.

### [NOTE] N2. lib/db/legacy.ts:286-302 - The "already moved" check is outside the transaction
Two tabs on first load both try to import. Today the second one fails on the unique team name and shows a wrong error. After B1 is fixed it would import two times. Move the check inside the transaction.

### [NOTE] N3. components/nav/Startup.tsx:22 - Banner text
"Your old match was kept and not changed." is added to every error, also to "Your old match was moved, but ... could not be renamed".

### [NOTE] N4. public/sw.js:36-43 - Offline after `logout`
`logout` deletes the precache, and nothing builds it again. When M5 uses it, offline mode stops working after sign-out until the worker version changes.

### [NOTE] N5. components/OfflineStatus.tsx - "works offline" can be wrong
If an update fails to install, the old worker is still active and the label still says ready. If the first install fails, `ready` never resolves and nothing is logged.

### [NOTE] N6. "Change bowler" is not stored
If the user taps "Change bowler" and reloads before picking, the old bowler comes back. This is recorded in `reports/T4.md`.

## Checked and found correct

- A random test of `syncLegacyMatch` (P5, 25 matches, 1141 actions: balls, extras, wickets, undo, swap, bowler change) found no difference between the engine state and the state rebuilt from the database, when saves finish normally.
- `repo.ts` writes each row and its outbox entry in one transaction. `appendEvent` gets `seq` inside the transaction. `undoLastEvent` never reuses a `seq`.
- `saveWithImage` leaves no unused media row when validation fails.
- No file outside M1 scope changes behaviour. `components/Setup.tsx`, `components/nav/Startup.tsx` and `Placeholder.tsx` are outside the task file lists but are small and needed.

## Verdict rationale

The data layer and the move of the old sample match are sound. Three faults must be fixed before the PR. A second match with the same team names cannot be created. A score save can stop halfway and leave wrong or unreadable data. Every new match stores a toss result that the user never entered.
