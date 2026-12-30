# Security Review: 019-groups-and-knockout

**Reviewed:** 2026-12-30
**Model:** claude-sonnet-5-6
**Stage:** verify (whole change)
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** who goes to the knockout, the results of the group matches, the points tables that explain the knockout, and the results of league and knockout tournaments.
- **Entry points:** the group choice, the question for level teams, the tournament edit form, the `id` in the address of `/tournament` and `/match`, a page that is open in two tabs, and the stored tournament, link, match and ball rows.
- **Trust boundaries:** the page into the store code, which checks the rules again inside one transaction. The app has no server, so today only the app and the owner of the device can change the rows. Change 005 adds a second writer.

## Summary

5 findings: 0 BLOCK, 1 WARN, 4 NOTE.

The review was done by reading code. No test, build or scan was run. The whole code base was not searched.

## Findings

### [WARN] lib/db/tournaments.ts:43 — SR-34 (Integrity): the points rules can change after the knockout is made
**Code:** `if (stored && (added.length > 0 || links.length !== teamIds.length || details.format !== stored.format || row.groups !== stored.groups || row.qualifyPerGroup !== stored.qualifyPerGroup || details.overs !== stored.overs || details.ballType !== stored.ballType)) {`
**Attack:** The knockout is made. A person with the device then edits the tournament and sets "Points for a win" to 0. The group tables are sorted again with the new rule, so a team that did not go through can show above a team that did. The knockout keeps the old teams, and no message says that the tables changed.
**Detail:** `pointsWin`, `pointsTie` and `pointsNr` are not in the locked list. The match results do not change, so the words of SR-34 are kept. But the tables no longer explain who went through. It can also happen by mistake: a change of the Format select sets the points back to 2, 1, 1 (`components/tournaments/TournamentForm.tsx:101`), and this stays when the old format is chosen again. In a league the edit is allowed by design (`lib/db/tournaments.test.ts:190`).
**Fix:** In `saveTournament`, when the tournament has a match with `stage === 'knockout'` and the format is `groups_knockout`, refuse a change of the three points values. Say "Remove the knockout first". Add a unit test that checks that nothing is written.

### [NOTE] lib/db/matchStore.ts:152 — SR-34 (Integrity): the lock does not cover a match with status "abandoned"
**Code:** `if (match.status === 'completed') await assertCanChange(match);`
**Attack:** No attack today, because no code read sets the status `abandoned`. A synced group row with that status, a stored toss and players can be opened again with `saveAction(id, version, { add: [] })`. It becomes `live` with no result, also when the knockout exists. The points table counted it before (`lib/db/pointsTable.ts:37`).
**Fix:** Call `assertCanChange` for every old status that is not `live`. Add a unit test.

### [NOTE] lib/db/legacy.ts:539 — SR-34 (Integrity): the old save path does not have the group lock
**Code:** `if (match.status !== status || canon(match.result) !== canon(result)) await update('matches', matchId, { status, result });`
**Attack:** No attack today. `syncLegacyMatch` can change a group result while the knockout exists, because it does not call `assertCanChange`.
**Detail:** This was also reported in 018. That review found no caller. Callers were not searched again.
**Fix:** Delete `syncLegacyMatch` if nothing uses it, or make it refuse a match with a `tournamentId`.

### [NOTE] lib/db/groups.ts:34 — SR-34 (Integrity): the answer is not tied to the question that the scorer saw
**Code:** `if (cuts.some((c, i) => c.places !== picks[i].length) || picks.flat().length !== chosen.length)`
**Attack:** No real attack. Another tab changes a group result just before the tap on "Make the knockout". The old answer is accepted if it also fits the new question, for example "A or B" changed to "A or C" and the answer is A. The scorer did not see the new question.
**Detail:** The page reads the table again on each change, so the time for this is very short. No team that is outside the current question can go through. `swapTeams` already takes the draw that the user saw (`lib/db/knockout.ts:80`).
**Fix:** Optional. Send the level teams that were shown, and refuse when they are not the same.

### [NOTE] lib/db/pointsTable.ts:38 — NFR-4 (fail loud): a group match with no group number is counted in group A
**Code:** `const group = (m.groupNo ?? 1) - 1;`
**Attack:** No attack today, because `makeFixtures` always sets the number (`lib/db/tournaments.ts:106`). A synced row with `groupNo: null` and two teams of group A is counted with no error, and can change who goes through. With teams of another group it gives a broken table, which is correct.
**Fix:** In a `groups_knockout` tournament, treat a finished match with no group number, or with a stage other than `group`, as broken.

## Requirements

- **SR-34: met for every path that the screens use.** See the WARN about the tables after the knockout is made.

| Rule | Status | Code and test |
|---|---|---|
| The tables come from the stored matches, inside the transaction | Met | `lib/db/groups.ts:24-25`, `:33`. The page sends only `id` and `chosen`. Test `lib/db/groups.test.ts:102`. |
| Only teams from the question, as many as the free places | Met | `lib/db/groups.ts:33-35`, `lib/domain/groups.ts:7-13`. Test `lib/db/groups.test.ts:133-135` covers too few, too many, a wrong group, an unknown id, a repeated id and a question that is gone. Test `lib/domain/groups.test.ts:11-22`. |
| A broken table is refused | Met | `lib/db/groups.ts:32`. Test `lib/db/groups.test.ts:164`. |
| A group match in progress is refused | Met | `lib/db/groups.ts:31`. Test `:127`, `:142`. |
| A second knockout is refused | Met | `lib/db/groups.ts:30`. Test `:111`. |
| Group results do not change while the knockout exists | Met for `completed` matches (see NOTE for `abandoned`) | `lib/db/knockout.ts:41-48`, `lib/db/matchStore.ts:152`. `chooseWinner` refuses a group match (`lib/db/knockout.ts:97`). No event can be added after a result (`lib/domain/engine.ts:98`). Test `:112`. |
| No group match starts while the knockout exists | Met | `lib/db/knockout.ts:55`, `lib/db/matchStore.ts:113` and `:130`. Test `:139`. |
| A group match has only teams of its group | Met | `lib/db/matchStore.ts:110-111`; the table also refuses it (`lib/db/pointsTable.ts:41`). Tests `lib/db/groups.test.ts:95`, `e2e/groups.spec.ts:56`. |
| A refused action writes nothing | Met | Each check is inside a write transaction. `refused()` compares the rows and the outbox count (`lib/db/groups.test.ts:18-22`). A failed write in the middle is tested at `:157-159`. |

- **SR-16: met.** Names are React text (`components/tournaments/GroupPicker.tsx:15`, `Qualifiers.tsx:28`, `FixtureList.tsx:98`, `PointsTable.tsx:34`). The changed components that were read have no `dangerouslySetInnerHTML`. `e2e/groups.spec.ts:4` and `:81` use a name written as an image tag and check that no image is made.
- **SR-30: met.** `makeFixtures` makes all groups in one transaction and checks inside it that there are no fixtures (`lib/db/tournaments.ts:98-108`). Tests `lib/db/tournaments.test.ts:129-151` use the same function with a league. There is no separate failed-write test for groups.
- **SR-31: met.** A broken group match gives no table for any group (`lib/db/pointsTable.ts:39-47`), and then no knockout. A database error is not shown as a broken match (line 44).
- **SR-32: met.** The knockout code reads only knockout matches (`lib/db/knockout.ts:17`, `:79`). The setup cannot change the teams of a knockout match (`lib/db/matchStore.ts:112`). The warning of 018 is closed: `saveAction` now refuses a `scheduled` match (`lib/db/matchStore.ts:130`, test `lib/db/knockout.test.ts:224`).
- **SR-33: met.** A swap can use only teams of the draw, so a team that did not qualify cannot come in (`lib/db/knockout.ts:81`). `makeKnockout` clears old seeds (`lib/db/groups.ts:37`, test `lib/db/groups.test.ts:145`). A swap can put two teams of one group in the first round. This is a choice of the user, which the spec allows.

## Answers to the three questions

- **Can a wrong team be sent to the knockout?** Not from any screen or store function read, with rows that the app made. The store works out the tables itself and takes only an answer that fits the current question. Changes to the stored rows are a matter for 005.
- **Can locked group results be changed?** Not from any screen read. Undo and start are refused. The points rules can still change the order of the tables (WARN). `abandoned` matches and `syncLegacyMatch` are not covered by the lock, but no current writer or caller was found.
- **Are the league and knockout formats broken?** No break was found by reading. A league is one group with every team (`lib/db/tournaments.ts:76-77`), its matches have no group number, and the group lock does not apply to stage `league` (`lib/db/knockout.ts:47`). A knockout still uses `makeDraw`, and `removeFixtures` with stage `knockout` removes all its matches.

## Other checks

- **Offline (AC-40):** `e2e/offline.spec.ts:107-136` makes groups, fixtures and the knockout with the network off.
- **Nothing personal is logged:** the new errors have ids and numbers, not names.
- **Secrets:** none seen in the files read.
- **New dependencies:** `package.json` was not read.
- **Not a security issue:** the store allows a knockout when no group match has a result. Only the page hides the button (`components/tournaments/Qualifiers.tsx:16`). Level teams are still asked about.
- **Not a security issue:** when the number of groups is made smaller and later bigger again, the old group of a team comes back, because `saveTournament` keeps `groupNo`. The group list on the page shows it.

## What change 005 (sync server) must check again

1. The group number of each team is 1 to `groups`, and each group has `qualifyPerGroup` teams or more.
2. Each group match has a group number and two teams of that group. The setup code expects this (`lib/db/matchStore.ts:110`).
3. A league tournament has `groups` equal to 1. `loadTournament` makes one list of all teams for each group number.
4. The seeds follow from the tables, and only qualified teams have a seed.
5. Group results, group match status and points rules are locked while there is a knockout. Check this also when two offline devices send changes in a different order.
6. Decide who can set groups, make the knockout and answer for level teams, and record who did it.

## Verdict Rationale

APPROVED_WITH_NOTES. There is no path in this change, for the app as it is now, that lets another person read or change data they should not, run code or take over an account. The screens follow SR-34, and the checks are inside the write transactions. The one warning is that the points rules stay open after the knockout is made, so the tables can stop matching the teams that went through. It is small to fix. The notes are for paths that need a new writer, such as sync in 005.


## After the review

- WARN (points can change after the knockout): fixed with a unit test.
- The notes are accepted; they need rows that the app does not make today. `abandoned` is written for 010 in `design.md`.
