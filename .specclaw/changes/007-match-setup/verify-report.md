# Verification Report: 007-match-setup

**Verified:** 2026-12-26
**Model:** Sonnet 5.6
**Verdict:** PASS

Judged at commit be49af0 against spec.md of 007. All 8 criteria lines are met (9 AC numbers, because AC-9 and AC-70 share one line). Criteria marked (part) are judged only for the part written there; the setup screens come in 014.

## Quotes

- **AC-10** `engine.test.ts`: `expect(tossText(cfg)).toBe('Beta won the toss and chose to bowl'); expect(cardText(replay(cfg, [])).split('\n')[1]).toBe('Beta won the toss and chose to bowl');` and `matchStore.test.ts`: `expect([m.inn[0].bat, m.cfg.toss, m.cfg.teams.A.keeper]).toEqual(['B', { winner: 'A', decision: 'bowl' }, s.xiA[1]]);`
- **AC-9, AC-70** `draft.test.ts`: `'Choose two different teams.'`, `for (const overs of ['', '0', '51', '2.5', 'ten'])`, `'Choose at least 2 players for Blues.'`, `'Choose the captain of Reds.'`, `'Choose the wicket-keeper of Blues.'`; `matchStore.test.ts`: `await expect(saveSetup(id, done(s), 'live')).rejects.toThrow('already started');`
- **AC-96** `actions.test.ts`: `for (const kind of ['bowler_change', 'batter_in', 'batter_in']) { const gone = undoEvents(g.events); ...`; `opening.spec.ts`: `await expect(page.getByRole('heading', { name: 'Opening batters · Team 2' })).toBeVisible();`
- **AC-40** `mobile.log`: `38 passed (4.4m)`; `desktop.log`: `38 passed (4.1m)`; both offline tests (`offline.spec.ts:48` and `:106`) are `ok` on both sizes.
- **AC-41** `unit.log`: `Tests 144 passed (144)`; `build.log`: `Generating static pages ... (11/11)`; `check.log`: `tsc --noEmit` with no error.
- **AC-58** `check.log`: `check-html: OK (56 source files scanned, no dangerouslySetInnerHTML).`; `teams.spec.ts`: `const name = '<img src=x onerror=alert(1)>';`
- **AC-62** `check.log`: `check-secrets: OK (205 text files scanned, no key-shaped strings).`
- **AC-90** `matchStore.test.ts`: `await expect(update('matches', saved, patch), why).rejects.toThrow(why); ... expect(await rows()).toEqual(before);`

## Acceptance Criteria

- ✅ **AC-10 (part):** `battingFirst` is tested for all four toss cases. The toss line is in `Scorecard.tsx` and in the text copy.
  - ⚠️ Edge case: no unit or browser test renders the line on the Scorecard tab. The unit test checks the text copy. The browser test is in 014.
- ✅ **AC-9, AC-70 (part):** The step checks refuse each listed case. A match is stored as `scheduled`, started once, and a second start is refused with nothing written.
- ✅ **AC-96:** The scorer chooses both openers of the 2nd innings. Before the first ball, Undo takes back one choice.
  - ⚠️ Edge case: in the browser, undo of the first batter in a match with a toss is not tested (no toss screen yet). The unit test covers it (the test setup has `first: 'A'`).
- ✅ **AC-40:** Both offline tests pass at 375 px and 1280 px.
- ✅ **AC-41:** Unit 144 passed, typecheck clean, build passes, e2e 38 passed on each size.
- ✅ **AC-58 (SR-16):** No `dangerouslySetInnerHTML`; the HTML team name and player name tests pass. The toss line is rendered as React text.
- ✅ **AC-62 (SR-20):** `package.json` and `package-lock.json` are unchanged, so there is no new dependency. Lock file committed, `.env*` ignored, no key-shaped strings.
- ✅ **AC-90 (SR-23):** `assertMatchRules` (`repo.ts`) runs on every create and on every update that names a setup field. Each rule has a test. No other write path changes a setup field.

**Spec edge cases**

- ✅ Match without a toss: no toss line, and the first batter cannot be undone (`opening.spec.ts`, `engine.test.ts`).
- ✅ Old row with one player on both sides can still be finished (`matchStore.test.ts`, "an old match that breaks a rule").
- ✅ Undo before the first ball of the 2nd innings takes back the last ball of the 1st (`opening.spec.ts`).

## Behaviour changes a user of the live version (main) will notice

- The openers of the 2nd innings are no longer put in automatically. The scorer chooses two batters (AC-96).
- When no ball is in the current innings, the batter panel says "Opening batters · <team>" with "Who faces the first ball?" / "Who is at the other end?". Before it said "Next batter".
- Undo now works before the first ball of the match ("Undo last choice"). On the batter panel, a button that did nothing is now hidden when nothing can be taken back.
- New match form: a name that is in both squads and typed on both sides now makes a second player with the same name. On main one player was on both sides. The Players page then shows the name twice.

Stored matches, scores, scorecards and scoring rules: no other difference found.

## Review and security findings

- **Review WARN 1 (live match that cannot be scored): fixed for what matters.** `saveSetup` refuses `live` without a complete toss and 2 players a side. It still accepts `live` with no captain or keeper. This is reasonable to leave: such a match opens and can be scored, and old matches have neither.
- **Review WARN 2 (shared name refused by the old form): fixed**, with a test in `legacy.test.ts`.
- **Review WARN 3 (Undo on the opening panel removes a ball): text fixed, behaviour left.** The button says "Undo last ball" when it removes a ball. The spec states the behaviour. A wrong first opener of the 2nd innings still means scoring the last ball again.
- **Review WARN 4 (XI step missed two cases): fixed**, with tests. A keeper who was removed from the XI has no own test; the code is the same as for the captain.
- **Review NOTE 1 (old draft overwrites a `scheduled` match; double tap makes two): left.** No screen calls `saveSetup` yet. 014 does not mention it.
- **Review NOTE 2 (date not checked): fixed**, with a test.
- **Security NOTE 1 (`live` with values not chosen): fixed** (same as Review WARN 1).
- **Security NOTE 2 (import refused for a shared player): fixed** (same as Review WARN 2).

## Issues

- `lib/db/matchStore.ts` (`saveSetup`): `live` is accepted without captain and keeper. 014 must keep `problem('xi', …)` before Start.
- `components/scoring/Pad.tsx` and `lib/domain/actions.ts` (`undoEvents`): see Review WARN 3.
- For 014: add the double-tap and stale-draft guard (Review NOTE 1) to its spec or tasks.
- **Paperwork:** `spec.md:5` still says Draft; `status.md` and `state.json` still say build in progress. `reports/T37.md` and `T38.md` give no test output of their own and point to this report.

## Test Results

Full run on be49af0 by the main session. I read the logs; they are newer than the commit (16:02 to 16:08, commit 15:59). The tree has no local changes.

```
unit.log     Test Files 9 passed (9), Tests 144 passed (144)
build.log    pages generated 11/11
check.log    typecheck clean, check-bundle OK, check-secrets OK (205), check-html OK (56)
mobile.log   (375 px): 38 passed
desktop.log  (1280 px): 38 passed
```

I also ran `npm run typecheck` and `npm run check` once each: both clean. I did not run the build, Playwright or the unit tests.

## Correction (2026-12-26, after the merge)

`draft.test.ts` was not run when this report was written: the Vitest config did not collect it. So it was no valid proof for AC-9 and AC-70 then. Change 014 fixed the config, and its tests passed on the first run.
