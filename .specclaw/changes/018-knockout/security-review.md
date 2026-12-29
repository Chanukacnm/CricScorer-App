# Security Review: 018-knockout

**Reviewed:** 2026-12-29
**Model:** claude-sonnet-5-6
**Stage:** verify (whole change)
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** the bracket (it decides who wins the tournament), the stored result of each match, and the balls of matches already played.
- **Entry points:** the `id` in the address of `/tournament` and `/match`; a page that is open in two tabs; the stored tournament, team, link, match and ball rows.
- **Trust boundaries:** the page into the store code, which checks the rules again inside one transaction. The app has no server, so today only the app and the owner of the device can change the rows. Change 005 adds a second writer.

## Summary

5 findings: 0 BLOCK, 1 WARN, 4 NOTE.

The review was done by reading code. No test, build or scan was run. The whole code base was not searched.

## Findings

### [WARN] lib/db/matchStore.ts:150 — SR-32 (Integrity): saveAction can start a match that is still "scheduled", with no check of the teams
**Code:** `const status = result ? 'completed' : 'live';`
**Attack:** The next match is saved for later with players and toss. Then an earlier result is undone, so its teams are not decided. A caller runs `saveAction(next.id, 0, { add: [] })`. The toss is stored, so the replay works, and line 153 sets the match to `live`. `assertReady` is never called. After that the earlier match cannot get a result again, because `bracket()` throws for a started match with wrong teams (`lib/domain/bracket.ts:39-40`) and the save is rolled back. Ball events can be saved in the same way.
**Detail:** `saveAction` refuses only a walk-over (line 130). It trusts that `saveSetup` started the match. No screen in the files read can reach this: `app/match/page.tsx:33-37` opens the setup, not the scoring screen, for a scheduled match, and a live match never goes back to `scheduled`. So this needs a new caller or a programming mistake.
**Fix:** In `saveAction`, after line 130, refuse a match with status `scheduled` (or call `assertReady(match)` when such a match has `stage === 'knockout'`). Add a unit test that uses a saved toss and checks that nothing is written.

### [NOTE] lib/db/legacy.ts:539 — SR-32 (Integrity): the old save path has none of the knockout rules
**Code:** `if (match.status !== status || canon(match.result) !== canon(result)) await update('matches', matchId, { status, result });`
**Attack:** No attack today. `syncLegacyMatch` can reopen or change a decided match. It does not refuse a walk-over, does not call `assertNextNotStarted`, and does not call `fillBracket`.
**Detail:** No caller was found in the files read. The scoring screen saves with `saveAction` (`lib/db/matchSaver.ts:32`), and the home page uses only `saveLegacyMatch`, which makes a new match outside a tournament. Other callers were not searched.
**Fix:** Delete `syncLegacyMatch` if nothing uses it, or make it refuse a match with a `tournamentId`.

### [NOTE] lib/db/knockout.ts:72 — SR-32 (Integrity): a choice can change in an archived tournament
**Code:** `if (result?.kind === 'tie') {`
**Attack:** No real attack. `chooseWinner` does not check that the tournament is archived. A choice after a tie, or "Undo walk-over", is still saved if the call arrives after the archive. Nobody moves on, because `fillBracket` stops (line 25). A new walk-over is refused, but with the wrong message "An earlier match has no result now".
**Detail:** The next match rule still applies. The tournament page shows "not found" after the archive, so a user can hardly reach this.
**Fix:** Optional. In `chooseWinner`, refuse when `loadTournament(match.tournamentId)` gives null, with a clear message.

### [NOTE] lib/db/matchStore.ts:155 — NFR-4 (fail loud): one broken match stops the deciding ball of every knockout match in that tournament
**Code:** `if (match.tournamentId && match.stage === 'knockout') await fillBracket(match.tournamentId);`
**Attack:** One match row has a wrong `bracketSlot` (today only by editing storage; after 005 also from another client). `bracket()` throws, so the last ball of any other knockout match of this tournament is not saved. The scorer sees the error text with no way to repair it.
**Detail:** No wrong winner is stored. This is the safe choice for this change. It matters more with sync.
**Fix:** None now. In 005, check pulled rows before they are stored.

### [NOTE] components/tournaments/Bracket.tsx:40 — the id is not encoded in a link
**Code:** ``{!walkOver && <Link className="btn pri" href={`/match?id=${m.id}`} aria-label={`${action(m)} match ${p.no}`}>{action(m)}</Link>}``
**Attack:** No attack today, because ids are UUIDs (`lib/domain/schemas.ts:15`) and the link stays inside the app. A synced row that was not checked could add query values. The same is true for `app/match/page.tsx:22` and `:58`.
**Fix:** Use `encodeURIComponent`.

## Requirements

- **SR-32: met for every path that the screens use. One gap in the store code (WARN).**

| Rule | Status | Code and test |
|---|---|---|
| The setup cannot change the teams | Met | `lib/db/matchStore.ts:110-111`. Test `lib/db/knockout.test.ts:149`. |
| A match starts only with decided teams | Met through `saveSetup`; gap through `saveAction` (WARN) | `lib/db/matchStore.ts:112`, `lib/db/knockout.ts:46-49`. Test `:119`. |
| Walk-over only with decided teams | Met | `lib/db/knockout.ts:76-77`. Test `:120`. |
| A result changes only while the next match has not started | Met | Choice, tie and walk-over: `lib/db/knockout.ts:70`. Undo of balls: `lib/db/matchStore.ts:152`. Tests `:94`, `:108`, `:130`. |
| The chosen winner is one of the two teams | Met | `lib/db/knockout.ts:69`; also `lib/domain/bracket.ts:41`. Test `:150`. |
| A walk-over takes no balls | Met | `lib/db/matchStore.ts:130`. Test `:157`. |
| A refused action writes nothing | Met | Each check is inside the write transaction. `refused()` compares the rows and the outbox count (`:26-30`). |

- **SR-16: met.** Names are React text and attribute values (`components/tournaments/Bracket.tsx:16-35`, `app/match/page.tsx:52`). The changed files that were read have no `dangerouslySetInnerHTML`. `e2e/knockout.spec.ts:34` and `:49` use a name written as an image tag and check that no image is made.
- **SR-17: met.** `through` is in the shared strict schema (`lib/domain/schemas.ts:129`), and every new write goes through `create` or `update`, which validate. `bracket()` also refuses a winner that did not play the match.
- **SR-30: met.** `makeDraw` stores the seeds and the matches in one transaction and checks inside it that there are no fixtures and that the teams are the same (`lib/db/knockout.ts:52-61`). Tests `lib/db/knockout.test.ts:53-60` cover wrong team lists, a failed write and two taps. `removeFixtures` refuses when any match is not scheduled (`lib/db/tournaments.ts:100`).

## Answers to the two questions

- **Can a decided result be changed?** Not from any screen read, once the next match has started. Before that, a change is allowed by design. The final can always be changed. `syncLegacyMatch` has no rule, but no caller was found.
- **Can a match with undecided teams be started or won?** It cannot be won. It cannot be started from a screen. `saveAction` alone would start it (WARN).

## Other checks

- **Nothing personal is logged:** the errors from `bracket()` and `chooseWinner` have match numbers and ids, not names.
- **Secrets:** none seen in the files read.
- **New dependencies:** the design says none. `package.json` was not read.
- **Not tested, not a security issue:** `useTournament` and `useMatches` are two separate queries (`app/tournament/page.tsx:16`, `components/tournaments/FixtureList.tsx:18`). Just after the draw, the bracket could get the new matches with the old empty draw, and show the "broken" message for a moment.

## What change 005 (sync server) must check again

1. Seeds are 1 to n, each number once. `loadTournament` only sorts them (`lib/db/tournaments.ts:61`) and does not check gaps or repeats.
2. One match for each place, with the round and slot inside the bracket, and the teams that follow from the results.
3. Status and result must agree. A `scheduled` or `live` row has no result. `bracket()` does not check the teams of a `scheduled` row, and moves a winner on from any row that has a result (`lib/domain/bracket.ts:37-41`).
4. `winner` and `through` are teams of the match. `through` is allowed only on a tie in a knockout.
5. A `win` or `tie` result must agree with the balls. The bracket trusts the stored result and does not replay.
6. A walk-over has no ball events. Do not accept balls for such a match.
7. A result must not change after the next match has started. Check this on the server, also when two offline devices send changes in a different order.
8. Decide who can draw, give a walk-over and choose after a tie, and record who did it.
9. The server must use the new schema with `through` before it accepts rows from this version.

## Verdict Rationale

APPROVED_WITH_NOTES. There is no path in this change, for the app as it is now, that lets another person read or change data, run code or take over an account. The screens follow SR-32, and the checks are inside the write transactions. The one warning is a missing check in `saveAction` that no screen can reach today. It is small to fix and is best fixed before 005 or a new caller uses that function.
