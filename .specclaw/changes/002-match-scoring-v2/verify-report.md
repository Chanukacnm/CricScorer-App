# Verification Report: 002-match-scoring-v2

**Verified:** 2026-12-25
**Model:** Sonnet 5.6
**Verdict:** PARTIAL

Judged at commit 307ef0a against spec.md of 002. 13 of 14 criteria are met. AC-12 is met only in part: nothing makes a stumping default to the keeper.

## Quotes

- **AC-11** `engine.test.ts`: `expect(g.inn.st).toBe(1); ... expect([c.tot, c.legal]).toEqual([6, 0]); ... expect([c.W[0].w, c.tot]).toEqual([0, 1]); ... expect(g.state.result).toEqual({ kind: 'win', winner: uuid(3), text: 'Beta won by 3 wickets' });`
- **AC-12** `engine.test.ts`: `expect(text({ type: 'caught', fielder: b(3) })).toBe('c b3 b b1'); ... toBe('run out (b3)'); ... toBe('st †b2 b b1'); ... toBe('c & b b1')`. Against the default: `expect(text({ type: 'stumped' }, b(2))).toBe('st b b1');` (b2 is the keeper here).
- **AC-13** `engine.test.ts`: `expect([c.tot, c.ext.wd, c.wk, c.legal, c.B[1].out?.t, c.W[0].w]).toEqual([2, 2, 1, 0, 'run_out', 0]);`
- **AC-16** `engine.test.ts`: `ball(4, 'none', undefined, false), ball(6, 'none', undefined, false), ball(4)` then `expect([c.B[0].r, c.B[0].f, c.B[0].s]).toEqual([14, 1, 0]);`
- **AC-40** `offline.spec.ts`: `await context.setOffline(true); ... .toBe('failed'); ... await playOfflineMatch(page); await page.reload(); ... toContainText('Offline Otters won by 1 wicket');` and `launchPersistentContext(dir, { ...opts, offline: true })` ... `await expect.poll(() => savedBalls(page)).toBe(8);`
- **AC-42** `m1-live-check.md`: `**Result:** M1 is live and its main flow works.`
- **AC-58** `teams.spec.ts`: `const name = '<img src=x onerror=alert(1)>';`; my run: `check-html: OK (52 source files scanned, no dangerouslySetInnerHTML).`
- **AC-62** my run: `check-secrets: OK (179 text files scanned, no key-shaped strings).`
- **AC-63** `actions.test.ts`: `for (let seed = 1; seed <= 200; seed++) { playBoth(seed, seen); }` with `same(g.state, m, ...); same(viaStorage(m, cfg), m, ...);` and `expect([...seen.outs].sort()).toEqual([...old.TYPES].sort());`
- **AC-64** `engine.test.ts`: `rows([...open, p({ extra: 'nb' }), p({ wicket: { type: 'bowled', playerOut: a(1) } })])` then `toEqual([1, 1]);`
- **AC-65** `actions.test.ts`: `expect(gone.map((e) => e.kind)).toEqual(['ball', 'batter_in', 'swap']); expect(g.remove(gone).state).toEqual(before);` and, over the break, `toEqual(second); ... toEqual(before);`
- **AC-66** `actions.test.ts`: `expect(events.length).toBeGreaterThanOrEqual(700); ... expect(times[2]).toBeLessThan(100);`
- **AC-88** `engine.test.ts`: `expect(err).toBeInstanceOf(MatchDataError); expect(err).toMatchObject({ matchId: MATCH, seq: drafts.length - 1, message: expect.stringMatching(why) });`

## Acceptance Criteria

- ✅ **AC-11:** Old scoring tests pass with player ids. `scoring.test.ts` (now in `lib/domain/`) is unchanged and passes. It has 10 tests: 8 are repeated with ids in `engine.test.ts`, and undo is covered by the undo tests in `actions.test.ts`.
  - ⚠️ Edge case: the tenth test builds the sample match with the old generator. It has no id version. The comparison test reads the same sample match through the new engine.
- ❌ **AC-12:** Fielder is recorded for caught, run out and stumped, and all four texts are right. **But "stumped defaults to the keeper" is not built.** `playBall` copies the wicket as given. I scored a stumping with a keeper set and no fielder: the stored wicket was `{"type":"stumped","playerOut":...}`, with no fielder, so the scorecard reads `st b b1`. A test asserts exactly this.
  - ⚠️ Note: 008 has "AC-12 (pad part)": the pad "offers the keeper first for stumped". That may be what the plan meant. But 002 AC-12 is a unit criterion and says "defaults", and no unit test or code in 002 does it.
- ✅ **AC-13:** A run out on a wide counts the wide and the completed run; the non-striker is out; the bowler gets no wicket.
- ✅ **AC-16:** A 4 or 6 without the boundary flag adds runs but no four or six.
- ✅ **AC-40:** Offline test passes on both sizes at 307ef0a (`off.log`, 4 passed).
- ✅ **AC-41:** My runs: 129 unit tests and typecheck pass. Build OK from the supplied evidence (I did not run it). E2E: see Test Results.
  - ⚠️ Edge case: there is no single full E2E run at the final commit. The full runs were at 14ff9b7, and mobile had 1 failure. 307ef0a changes only one test time limit and its comment, and only the offline tests were run again.
- ✅ **AC-42:** M1 is deployed and checked on the live URL (`m1-live-check.md`: 72 browser tests, 69 passed and 3 failed first; the 3 passed when run again).
- ✅ **AC-58 (SR-16):** No `dangerouslySetInnerHTML`; the HTML team name and player name tests are in `teams.spec.ts` and `players.spec.ts` and pass.
- ✅ **AC-62 (SR-20):** No new dependency (`package.json` and `package-lock.json` are unchanged). Lock file committed, `.env*` ignored, no key-shaped strings. I also searched the git-ignored logs: no keys (only old reports that name the prefixes).
- ✅ **AC-63:** Old and new engine agree on the sample match (half-way and finished) and 200 random matches. Every extra and old wicket type and every result kind is reached.
  - ⚠️ Edge case: the test does not compare right after a batter or bowler tap (`continue` comes before `same`). I counted the stored logs it does compare: they end with `batter_in` 328 times, `bowler_change` 140, `swap` 353 and `ball` 9211. I also added the two missing comparisons in a temporary copy: all 200 matches still agreed.
  - ⚠️ Edge case: the crease of a new innings is compared only after its first ball (the engines differ there by design). "Every extra and wicket type" is reached across the random matches, not in one match. The old engine has no caught-and-bowled.
- ✅ **AC-64:** A bowled on a free hit still opens. Unknown player ids and event orders that cannot be scored throw with match and event.
- ✅ **AC-65:** Undo removes the ball with the choices after it, also over the innings break and a finished match; it removes nothing before the first ball.
- ✅ **AC-66:** 704 events, median of 5 under 100 ms.
  - ⚠️ Edge case: measured on a computer, not on a mid-range phone (NFR-2).
- ✅ **AC-88 (SR-21):** Each listed case has a test: player outside the XI (batter, other side, bowler, fielder), batter who is out coming in, innings not open, ball after the innings ended, ball after the match ended, and another match. Each throws `MatchDataError` with match id and `seq`.
  - ⚠️ Edge case: "retiring a batter who is not at the crease" throws only because no `retire` event has a rule yet. 009 must add the real check.
  - ⚠️ Edge case: a `batter_in` for a batter at the other end is accepted as a move, not an error. This is needed for version 1 data (see below).

**Spec edge cases:** no ball run out as last wicket mid-over ✅ (`[true, 2, 1]`); target reached on a wide or no ball ✅ (`result?.kind` is `'win'`); undo across the innings break ✅.

## Review and security findings

- **BLOCK (batter_in) is fixed.** A new batter on top of a not-out batter now fails unless that batter is put back by the next `batter_in`. Tests cover: same end twice, replaced at the end of the log, before a ball, two replaced. One player can never be at both ends.
- **Why the stricter fix was not used: the reason is true.** `planEvents` in `lib/db/legacy.ts` writes `batter_in striker` then `batter_in non_striker`; it finds a `swap` only when both ends were already filled. I printed its output for "new batter, then swap". Non-striker out: `batter_in striker 102` (onto the end that still holds 100), then `batter_in non_striker 100`. Striker out: `batter_in striker 101` (101 is still at the other end). "Fail when the end is filled or the player is at the other end" would stop these matches from opening. AC-88 is still met.
- **WARN (stored comparison) is fixed** in substance: `viaStorage` now runs inside the loop. The test name "after every tap" says a little more than the test does (see AC-63).
- **Security WARN (fielder) is fixed:** `playBall` refuses a fielder outside the bowling side, with a test.
- **Security NOTE (payload shape) is still open**, see Issues.

## Test Results

Unit, run by me:

```
npx vitest run lib/domain/engine.test.ts lib/domain/actions.test.ts
Test Files  2 passed (2)
     Tests  47 passed (47)

npx vitest run
Test Files  8 passed (8)
     Tests  129 passed (129)
```

`npm run typecheck` clean, `check-secrets` OK (179 files), `check-html` OK (52 files). `check-bundle: OK (19 files)` is from `check.log`.

E2E, Playwright (not run by me; from the supplied logs):

```
14ff9b7  desktop (1280 px): 36 passed (2.8m)
14ff9b7  mobile  (375 px):  35 passed, 1 failed (offline.spec.ts:106, 150 s test time limit)
307ef0a  offline.spec.ts, both sizes: 4 passed (44.8s)
r.log    shell.spec.ts:33, desktop, repeated: 10 passed
```

- The mobile failure: I opened its trace. `Close context` took 84.5 s; no step had an assertion error. 307ef0a raises only this test's limit from 150 s to 300 s.
- An earlier run also had one desktop failure in `shell.spec.ts:33` (the Undo save was not seen in 5 s; the computer was busy). This comes from the dispatcher; its log is not in `logs/`, so I did not see it. The test passed in the full rerun and 10 of 10 in `r.log`.

## Issues Found

1. **Stumping does not default to the keeper (AC-12, not met).** **Fix:** in `playBall`, for `stumped` with no fielder, use the bowling side's keeper when one is stored, and add a unit test (old stored balls stay as they are). Or change the AC-12 wording so the default belongs to 008; that needs the owner's approval.
2. **Replay trusts the payload shape (NFR-4, note).** A damaged `ball` row with no `runs` gives `NaN`, not a named error. No current write path can make one. **Fix:** make sync validate with `matchEventSchema`, or parse on load.
3. **Runs with a bowled, caught, LBW or hit wicket are accepted by `playBall` (note).** **Fix:** already in 008 AC-91.
4. **Random comparison skips batter and bowler taps (AC-63, small).** **Fix:** add `same(...)` before the two `continue` lines. It passes today.
5. **E2E timing on a busy computer (note).** One time limit and one 5 s wait failed once each. **Fix:** watch them; run the full suite once at the final commit before the PR.
6. **Records are out of date (small).** `status.md` still shows Build and Verify as "-", and `spec.md` says Draft.

## Summary

**Passed:** 13/14 criteria
**Failed:** 1/14 criteria (AC-12, in part)
**Verdict:** PARTIAL
