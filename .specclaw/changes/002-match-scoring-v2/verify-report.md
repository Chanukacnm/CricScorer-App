# Verification Report: 002-match-scoring-v2

**Verified:** 2026-12-25
**Model:** Sonnet 5.6
**Verdict:** PASS

Judged at commit 6a9b94c against spec.md of 002. All 14 criteria are met. This replaces the report on 307ef0a, which was PARTIAL (AC-12: a stumping did not default to the keeper).

## Quotes

- **AC-11** `engine.test.ts`: `expect(g.inn.st).toBe(1); ... expect([c.tot, c.legal]).toEqual([6, 0]); ... expect([c.W[0].w, c.tot]).toEqual([0, 1]); ... expect(g.state.result).toEqual({ kind: 'win', winner: uuid(3), text: 'Beta won by 3 wickets' });`
- **AC-12** `engine.test.ts`: `expect(text({ type: 'caught', fielder: b(3) })).toBe('c b3 b b1'); ... toBe('run out (b3)'); ... toBe('st †b2 b b1'); ... toBe('c & b b1')`. Default: `expect(text({ type: 'stumped' }, b(2))).toBe('st †b2 b b1'); ... toBe('st b3 b b1'); ... expect(text({ type: 'caught' }, b(2))).toBe('ct b b1');`. `actions.ts`: `b.wicket?.fielder ?? (b.wicket?.type === 'stumped' ? bowling.keeper ?? undefined : undefined)`
- **AC-13** `engine.test.ts`: `expect([c.tot, c.ext.wd, c.wk, c.legal, c.B[1].out?.t, c.W[0].w]).toEqual([2, 2, 1, 0, 'run_out', 0]);`
- **AC-16** `engine.test.ts`: `ball(4, 'none', undefined, false), ball(6, 'none', undefined, false), ball(4)` then `expect([c.B[0].r, c.B[0].f, c.B[0].s]).toEqual([14, 1, 0]);`
- **AC-40** `offline.spec.ts`: `await context.setOffline(true); ... .toBe('failed'); ... await playOfflineMatch(page); await page.reload(); ... toContainText('Offline Otters won by 1 wicket');` and `launchPersistentContext(dir, { ...opts, offline: true })` ... `await expect.poll(() => savedBalls(page)).toBe(8);`
- **AC-42** `m1-live-check.md`: `**Result:** M1 is live and its main flow works.`
- **AC-58** `teams.spec.ts`: `const name = '<img src=x onerror=alert(1)>';`; my run: `check-html: OK (52 source files scanned, no dangerouslySetInnerHTML).`
- **AC-62** my run: `check-secrets: OK (180 text files scanned, no key-shaped strings).`
- **AC-63** `actions.test.ts`: `for (let seed = 1; seed <= 200; seed++) { playBoth(seed, seen); }` with `check(step)` (`same(g.state, m, ...)` and `same(viaStorage(m, cfg), m, ...)`) after batter, bowler, swap, undo and ball taps, and `expect([...seen.outs].sort()).toEqual([...old.TYPES].sort());`
- **AC-64** `engine.test.ts`: `rows([...open, p({ extra: 'nb' }), p({ wicket: { type: 'bowled', playerOut: a(1) } })])` then `toEqual([1, 1]);`
- **AC-65** `actions.test.ts`: `expect(gone.map((e) => e.kind)).toEqual(['ball', 'batter_in', 'swap']); expect(g.remove(gone).state).toEqual(before);` and, over the break, `toEqual(second); ... toEqual(before);`
- **AC-66** `actions.test.ts`: `expect(events.length).toBeGreaterThanOrEqual(700); ... expect(times[2]).toBeLessThan(100);`
- **AC-88** `engine.test.ts`: `expect(err).toBeInstanceOf(MatchDataError); expect(err).toMatchObject({ matchId: MATCH, seq: drafts.length - 1, message: expect.stringMatching(why) });`

## Acceptance Criteria

- ✅ **AC-11:** Old scoring tests pass with player ids. `scoring.test.ts` (now in `lib/domain/`) is unchanged and passes. It has 10 tests: 8 are repeated with ids in `engine.test.ts`, and undo is covered by the undo tests in `actions.test.ts`.
  - ⚠️ Edge case: the tenth test builds the sample match with the old generator. It has no id version. The comparison test reads the same sample match through the new engine.
- ✅ **AC-12:** Fielder is recorded for caught, run out and stumped, and all four texts are right. A stumping with no fielder now stores the bowling side's keeper. A given fielder wins over the default, and the default is used only for a stumping. Old stored balls are not changed.
  - ⚠️ Edge case: with no keeper stored (version 1 matches) a stumping keeps no fielder and reads `st b b1`. 008 says the pad then asks for one.
  - ⚠️ Edge case: a fielder other than the keeper is accepted for a stumping (`st b3 b b1`). No criterion refuses it.
- ✅ **AC-13:** A run out on a wide counts the wide and the completed run; the non-striker is out; the bowler gets no wicket.
- ✅ **AC-16:** A 4 or 6 without the boundary flag adds runs but no four or six.
- ✅ **AC-40:** Both offline tests pass on both sizes in the full run at 6a9b94c.
- ✅ **AC-41:** Unit: 130 passed (`unit.log`). Typecheck passes (my run). Build passes (`build.log`). E2E: 36 passed at 375 px and 36 at 1280 px in one full run.
  - ⚠️ Note: I did not run the build or Playwright. The logs do not name the commit. `.next/BUILD_ID` (01:45:32) is newer than the commit (01:44:45), and the tree had no local changes.
- ✅ **AC-42:** M1 is deployed and checked on the live URL (`m1-live-check.md`: 72 browser tests, 69 passed and 3 failed first; the 3 passed when run again).
- ✅ **AC-58 (SR-16):** No `dangerouslySetInnerHTML`; the HTML team name and player name tests are in `teams.spec.ts` and `players.spec.ts` and pass.
- ✅ **AC-62 (SR-20):** No new dependency (`package.json` and `package-lock.json` are unchanged). Lock file committed, `.env*` ignored, no key-shaped strings. I also searched the git-ignored logs: no keys (only old reports that name the prefixes).
- ✅ **AC-63:** Old and new engine agree on the sample match (half-way and finished) and 200 random matches. Every extra and old wicket type and every result kind is reached.
  - ⚠️ Edge case: the comparison now also runs after batter and bowler taps. Only a batter tap before the first ball of an innings is skipped; the bowler tap right after it is compared.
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
- **WARN (stored comparison) is fixed:** `viaStorage` runs inside the loop, and since 6a9b94c also after batter and bowler taps.
- **Security WARN (fielder) is fixed:** `playBall` refuses a fielder outside the bowling side, with a test.
- **Security NOTE (payload shape) is still open**, see Issues.

## Test Results

Unit, run by me at 6a9b94c:

```
npx vitest run lib/domain/engine.test.ts lib/domain/actions.test.ts
Test Files  2 passed (2)
     Tests  48 passed (48)
```

`npm run typecheck` clean, `check-secrets` OK (180 files), `check-html` OK (52 files).

Full run at 6a9b94c (not run by me; from `logs/`):

```
unit.log     Test Files 8 passed (8), Tests 130 passed (130)
build.log    Compiled successfully
check.log    check-bundle OK (19 files), check-secrets OK (180), check-html OK (52)
mobile.log   (375 px):  36 passed (2.8m)
desktop.log  (1280 px): 36 passed (2.8m)
```

History of earlier failures:

- At 14ff9b7 mobile had 35 passed, 1 failed (`offline.spec.ts:106`, 150 s test time limit). I opened its trace: `Close context` took 84.5 s; no step had an assertion error. 307ef0a raised only this test's limit to 300 s. After that the 4 offline tests passed (`off.log`).
- An earlier run also had one desktop failure in `shell.spec.ts:33` (the Undo save was not seen in 5 s; the computer was busy). This comes from the dispatcher; its log is not in `logs/`, so I did not see it. The test passed in the next full run and 10 of 10 in `r.log`.
- Neither failure came back in the full run at 6a9b94c. My earlier unit runs at 307ef0a had 129 passed.

## Issues Found

No blocking issues. Fixed since the report on 307ef0a: the keeper default (AC-12), the missing comparisons (AC-63), the spec status, and the full run at the final commit. Still open, none needed for this verdict:

1. **Replay trusts the payload shape (NFR-4).** A damaged `ball` row with no `runs` gives `NaN`, not a named error. No current write path can make one. **Fix:** make sync validate with `matchEventSchema`, or parse on load.
2. **Runs with a bowled, caught, LBW or hit wicket are accepted by `playBall`.** **Fix:** already in 008 AC-91.
3. **`retire` has no rule yet (AC-88).** It throws for any retire event. **Fix:** 009 must add the "not at the crease" check.
4. **E2E timing on a busy computer.** One time limit and one 5 s wait failed once each. In the passing full run at 6a9b94c the restart test still took 2.4 min (desktop) and 2.3 min (mobile), against 11.7 to 29.5 s in `off.log`. **Fix:** watch it; find out why Chrome closes slowly before it reaches the 300 s limit.
5. **`status.md` still shows Build and Verify as "-".** The SpecClaw script writes these rows after this verdict.

## Summary

**Passed:** 14/14 criteria
**Failed:** 0/14 criteria
**Verdict:** PASS
