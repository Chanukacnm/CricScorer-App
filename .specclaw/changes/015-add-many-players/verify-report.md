# Verification Report: 015-add-many-players

**Verified:** 2026-12-26
**Model:** Sonnet 5.6
**Verdict:** PASS

Judged at commit 22f0dc9 against spec.md and security-requirements.md of 015. AC-97, 98, 99, 100, 101, 40, 41, 58, 62 and SR-28 are met. No test failed. Some proofs are weaker than others, see "Open points".

## Test results

Full run on 22f0dc9 by the main session. I read the logs. All are newer than the commit (commit 22:15:29, logs 22:16:56 to 22:22:21, `.next/BUILD_ID` 22:16:48). The tree was clean when I checked.

| Log | Command | Result |
|-----|---------|--------|
| `unit.log` | `npm test` (`vitest run`) | `Test Files 11 passed (11)`, `Tests 170 passed (170)` |
| `build.log` | `npm run build` | compiled, TypeScript finished, pages 11/11 |
| `check.log` | `npm run check` | typecheck clean, check-bundle OK (20 files), check-secrets OK (227), check-html OK (62) |
| `mobile.log` | Playwright, project `mobile` (375 px) | 46 tests, `46 passed (4.8m)` |
| `desktop.log` | Playwright, project `desktop` (1280 px) | 46 tests, `46 passed (4.3m)` |

No line in the two browser logs says failed, flaky or skipped.

Run by me, once each:

- `npx vitest run lib/domain/playerNames.test.ts lib/db/repo.test.ts`: 2 files, 33 tests passed.
- `npx tsc --noEmit`: exit 0.

I did not run the build, a server or Playwright.

## Acceptance criteria

| ID | Result | Evidence | How strong |
|----|--------|----------|------------|
| AC-97 | Met | `playerNames.test.ts`, "AC-97" (5 tests, passed in my run). Exact arrays check empty lines, double spaces, `1.`, `2)`, `-`, order, commas on one line, and `'Perera, Kamal'` kept in a list of lines. | Strong |
| AC-98 | Met | `playerNames.test.ts`, "AC-98": empty list, short name, long name, twice, already in squad, 51 names, each with its message. `repo.test.ts` "refuses %s and writes nothing" checks player count and outbox count for short, twice, in squad and 51. | Strong. "Nothing is saved" has no test for the empty list and the long name. By the code, `checkNames` runs before the first write (`repo.ts`, `addPlayers`). |
| AC-99 | Met | `names-box.spec.ts:14`, ok 8 at both sizes. 11 numbered lines, one double click, `Squad (11)`, reload, all 11 names found. | Strong |
| AC-100 | Met | `names-box.spec.ts:44`, ok 10 at both sizes. `Alpha · 12 chosen`, all 12 `aria-pressed`, captain, one Beta player, both team selects, overs 7, `Player K` on the Players page. | Good. Ball type, ground, date and wicket-keeper are not checked. All are held in the same `Wizard` state. |
| AC-101 | Met | `names-box.spec.ts:30`, ok 9 at both sizes. After the refusal the box has the same three lines and the squad is empty. | Good. Tested on the team page only. The XI step uses the same `NamesBox`. |
| AC-40 | Met | `offline.spec.ts:41` (ok 11) and `offline.spec.ts:99` (ok 12) passed at both sizes. The first one adds a player through the new box with the network off. | Strong |
| AC-41 | Met | The table above. | Strong |
| AC-58 (SR-16) | Met | `names-box.spec.ts:30`: the HTML name is in the button name and `main img[src="x"]` has count 0. Also `players.spec.ts:206` and `teams.spec.ts:84`. check-html OK. | Good. The new test does not check the visible text itself. By the code it is a React text child (`Squad.tsx`, `<span>{player.fullName}</span>`). |
| AC-62 (SR-20) | Met | `git diff main...HEAD` has no change in `package.json` or `package-lock.json`. check-secrets OK (227 files). The script scans tracked and new files, so `.specclaw/changes/` is included. | Strong |
| SR-28 | Met | `repo.test.ts`, "SR-28: many players at once" (8 tests, passed). The limit, schema and repeat checks are inside `addPlayers`, in one transaction. A second-write failure test checks that players, squad and outbox stay unchanged. | Strong |

## Spec edge cases

- ✅ Other capitals or more spaces count as the same name (unit tests).
- ✅ Same name in another team: a new player is made. The note under the box says each name becomes a new player.
- ✅ A double tap adds the players once (e2e: `dblclick`, and a second click with `detail: 2`; unit: two calls at the same time). Not tested by touch.
- ✅ Archived team is refused (unit). ⚠️ A removed team from a second tab has no test of its own; it takes the same `get('teams')` check.
- ⚠️ More than 15 names in the XI step: no test. By the code, `choose` adds all ids and the old 15 limit still applies.

## Review findings

- **WARN (slow double tap): fixed** for the names box. The submit button ignores `detail > 1` (`NamesBox.tsx`). The Remove button has the same guard (`Squad.tsx`). The e2e test sends both late clicks.
- **NOTE 1 (list marks): partly fixed.** En dash, `1 - Kamal`, `- 2. Nimal` and `(3) Saman` are cleaned, with a unit test. A line with only `12` is still accepted as a name (checked in Node).
- **NOTE 2 (no rollback test): fixed** (`repo.test.ts`, "a write that fails in the middle leaves nothing behind").
- **NOTE 3 (test quality): fixed.** Captain, Beta player and team selects are checked. The long-name message now has the name, cut at 60 characters, with a unit test.

## Security notes

security-review.md was written before the last commit (it quotes the old pattern in `parseNames`).

| Note | State |
|------|-------|
| 1. No size limit on pasted text (`textarea` has no `maxLength`) | Open |
| 2. Refused name repeated in full | Fixed |
| 3. Hidden Unicode characters pass duplicate and length checks | Open |
| 4. A pasted list can carry phone numbers | Open |

The new pattern in `parseNames` has a repeated group. I timed it on inputs up to 100,000 characters: under 10 ms.

## Open points

None breaks an acceptance criterion.

1. **Slow double tap in the XI step, not verified.** After "Add N players" the box closes and the XI step shows. The second tap can land on a player button, which has no click count guard (`XiStep.tsx`), and could take one player out. Players are still added once. Found by reading the code, not reproduced.
2. **Side effect of the Remove guard, by reading the code.** Two quick taps at the same place to remove two players one after the other: the second is ignored, with no message.
3. **A line with only digits** is accepted as a name (Review NOTE 1).
4. **Security notes 1, 3 and 4** are open.
5. **Weak or missing tests:** XI step details other than overs, wicket-keeper, error text kept in the XI step, more than 15 names.
