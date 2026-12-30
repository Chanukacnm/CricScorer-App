# Verify Report: 020-tournament-leaders

**Verified:** 2026-12-30
**Commit:** cb6268e, compared with main

## Verdict

**Verdict:** PASS

All criteria pass. The gaps below do not block the change.

## Criteria

| Criterion | Result | Evidence |
|---|---|---|
| AC-29 seven lists, top 5, minimum balls and overs | Pass | `lib/domain/leaders.ts:37,46-47,85`; `leaders.test.ts:14-36`. Runs, wickets, best bowling and economy worked out by hand, and the other three checked, against FR-42: all agree. 30 balls in, 29 out; 36 balls bowled in, 35 out. |
| AC-131 shared places, equal players after the fifth | Pass | `leaders.ts:84,86`; `leaders.test.ts:54` (place 1,2,2,2,2 and `more: 2`, order of names checked by hand). |
| AC-132 extras and run outs as on the scorecard | Pass | `playerFigures` uses `calc` (`leaders.ts:11-18`, `engine.ts:177-223`); `leaders.test.ts:68` (13 off 5 and 15 runs in 4 balls, checked by hand). |
| AC-133 every stage, Undo, new name | Pass | `lib/db/leaders.ts:19`; `lib/db/leaders.test.ts:23,41`. |
| AC-135 old figures replayed once and stored; a broken match does not stop the others | Pass | `pointsTable.ts:33-44`, `hooks.ts:51-62`; `lib/db/leaders.test.ts:79`. See gaps 1 and 2. |
| AC-134 league and knockout, empty list, links | Pass | `Leaders.tsx:23,32,42`; `e2e/leaders.spec.ts:19,62`, both sizes. |
| AC-40 offline | Pass | `e2e/leaders.spec.ts:19` (offline part), both sizes. |
| AC-41 tests, typecheck, build, e2e | Pass | See totals. |
| AC-42 019 live before the first task | Pass | 4686bc4 is on main. The live site answers 200. `019/verify-report.md` records the earlier live checks. The run of 62/62 per size was reported to me; I did not see its log. |
| AC-58 names as text, no sideways scroll | Pass | `e2e/leaders.spec.ts:19` (40-letter name, HTML-like name, no `img`, nothing cut off at 375 px); `check-html` OK. |
| AC-62 no new dependency, no key | Pass | No change in `package.json` or the lock file; `check-secrets` OK (348 files). |
| SR-35 no lists for a broken match, and it is named | Pass | `lib/db/leaders.ts:20-23`, `pointsTable.ts:23,47-55`; `lib/db/leaders.test.ts:96`, `e2e/leaders.spec.ts:62`. |

## Review findings marked fixed

All are really fixed.

| Finding | Check |
|---|---|
| Old figures replayed at each visit | `keepFigures`, with a test. |
| Later best innings and spell not tested | `leaders.test.ts:43`; mutation 1 makes it fail. |
| No column headers | `thead` in `Leaders.tsx`. No test checks it. |
| `finished` counted walk-overs | `lib/db/leaders.ts` counts only matches with figures; `lib/db/leaders.test.ts:41`. |
| Archived player link not tested | `e2e/leaders.spec.ts:19` (2 links for 3 rows). |
| Walk-over with balls accepted (security WARN) | `pointsTable.ts:50`; mutation 2 makes two tests fail. |
| Team ids of saved figures | `lib/db/leaders.ts:23`, with a test. |
| Match id in the link | Encoded in `Leaders.tsx:20`. |
| Wrong `rev` or result not tested | `lib/db/leaders.test.ts:57`. |
| Note for 005 | `design.md` includes pulled events. |

## Test totals (full run)

- Unit: 385 of 385 passed.
- `npm run check` (typecheck, bundle, secrets, HTML): passed.
- Build: passed.
- Browser: 64 of 64 passed at 375 px, 64 of 64 at 1280 px.

## Mutations (in a temporary worktree, removed afterwards)

1. Keep the first best innings and spell: 1 test failed.
2. Remove the check for balls in a walk-over: 2 tests failed.
3. Strike rate minimum `>` in place of `>=`: 2 tests failed.

## Gaps

1. `keepFigures` skips a broken match only for `MatchDataError` (`pointsTable.ts:42`). A damaged event that gives another error (for example a ball with no payload) stops the storing of the later matches. The tables still name the broken match, and the figures stay correct; the page is only slower. Read from the code, not run. No test covers it.
2. No test fails if the page stops calling `keepFigures` (`hooks.ts`, `tournament/page.tsx`). The function itself is tested.
3. NFR-2 (under 500 ms for 32 teams): the dispatcher measured it, see the last bullet of `design.md` (32 teams, 496 matches, desktop Chrome). Later visits take about 0.5 s with page load. The first visit after this update takes about 7 s, once. I did not repeat the measurement. It is not one of the criteria of this change.
4. `security-requirements.md` says for 005 that figures are deleted when a match is pulled. `design.md` also says when an event is pulled. Use `design.md`.

## Second check

**Commit:** f8a0bd2 ("read all saved figures in one go")
**Result:** PASS. The behaviour is the same.

- `countMatches` filters the finished matches first, with the same rule, and reads their figures from that list. So index `i` of the figures belongs to match `i`.
- A missing row gives `undefined`, and the balls are replayed. A row with an old version, `rev` or result is still refused by `isCurrent`.
- Both callers of `countMatches` have `meta` in their transaction.
- Live queries: a temporary test (not kept) showed that the points table and the leaders load again when a missing row is added and when a row changes.
- `lib/db/leaders.ts`: with no new player ids, the empty read is skipped. The result is the same.
- `lib/db/leaders.test.ts`, `pointsTable.test.ts`, `groups.test.ts`: 22 of 22 passed.

I did not run the build, the whole test suite or the browser tests on this commit. The totals above are for cb6268e. Line numbers of `pointsTable.ts` above are also for cb6268e.

## After the verify

- Final full run on f8a0bd2: 385 of 385 unit tests, build and `npm run check` OK, 64 of 64 browser tests at 375 px and 64 of 64 at 1280 px. After it only documents changed.
- Gap 4 closed: `security-requirements.md` now also names pulled events.
- Gaps 1 and 2 accepted: a broken match hides the tables anyway, and without `keepFigures` the page is slower but correct.
