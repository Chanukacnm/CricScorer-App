# Security Review: 021-swap-draw

**Reviewed:** 2026-12-29
**Model:** claude-sonnet-5-6
**Stage:** verify (whole change)
**Verdict:** APPROVED_WITH_NOTES

## Threat Model

- **Assets:** the draw, which decides who plays whom, and the players and toss already set for a match.
- **Entry points:** the swap form; a page that is open in two tabs; the stored tournament, link and match rows (and, after 005, the sync server).
- **Trust boundaries:** the page into the store code, which checks the rules again inside one transaction. The app has no server, so today only the app and the owner of the device can change the rows.

## Summary

4 findings: 0 BLOCK, 1 WARN, 3 NOTE.

The review was done by reading code. No test, build or scan was run. The whole code base was not searched.

## Findings

### [WARN] lib/db/knockout.ts:65 — SR-33 (Integrity): a swap form that is out of date still changes the draw
**Code:** `export async function swapTeams(id: string, one: string, two: string): Promise<void> {`
**Attack:** The user opens the form in two tabs and chooses the same two teams in both. The first submit swaps them. The second submit swaps them back, so the stored draw is the old one. In the same way, if the other tab removed the fixtures and made a new draw, the old choice is applied to the new draw.
**Detail:** `swapTeams` gets only the two team ids (`components/tournaments/SwapTeams.tsx:13`). It cannot know which draw the user was looking at. Every rule of SR-33 is still checked, and the bracket shows the stored result. Each swap also clears the players and toss of the changed matches. The second fast tap in one tab is stopped (`components/tournaments/FixtureList.tsx:36`).
**Fix:** Keep the draw from the moment the form opens, pass it to `swapTeams`, and refuse inside the transaction when the stored draw is different. Add a unit test that runs the same swap twice with the same old draw.

### [NOTE] lib/db/knockout.ts:76 — SR-33 (Integrity): the new seed is a position, not the stored seed of the other team
**Code:** `if (other !== null) await update('tournamentTeams', l.id, { seed: draw.indexOf(other) + 1 });`
**Attack:** No attack today. It is right only when the stored seeds are 1 to n. With seeds 5, 6, 7, 8 (possible only from rows that `makeDraw` did not write, for example after 005), a swap of the first and last team writes 4 and 1. The last team goes to the top, but the first team goes to second place and not to the end. A wrong draw is stored.
**Detail:** `loadTournament` only sorts the seeds (`lib/db/tournaments.ts:61`). In the app as it is now, `makeDraw` writes 1 to n (`lib/db/knockout.ts:59`), and the teams cannot change while there are fixtures (`lib/db/tournaments.ts:36-40`).
**Fix:** Write every link from the new order (the old `draw` with the two ids exchanged), or exchange the two stored `seed` values.

### [NOTE] lib/db/knockout.ts:70 — SR-33 (Integrity): the format of the tournament is not checked
**Code:** `if (!matches.length || one === two || !draw.includes(one) || !draw.includes(two)) throw new TournamentRuleError('Choose two different teams of the draw.');`
**Attack:** No wrong data is stored. A tournament that had a knockout draw keeps the seeds after it is changed to a league. A late call on that league passes line 70. Then `bracket()` throws at line 73, because league matches have no place in a bracket, and nothing is written. The user gets only the general "could not be saved" message.
**Detail:** The refusal depends on a check that is meant for something else. The league test (`lib/db/knockout.test.ts:126-128`) uses a league that never had seeds, so this path is not tested.
**Fix:** Refuse when `found.tournament.format !== 'knockout'`, and add the league-with-old-seeds case to the test.

### [NOTE] lib/db/knockout.ts:28 — SR-32 (Integrity): a match that waits after Undo keeps its old teams after a swap
**Code:** `if (!b || !('team' in a && 'team' in b)) continue;`
**Attack:** No wrong result can be stored. After a walk-over is taken back, the row of the next match keeps the old pair. After a swap, one of these teams can have another place in the draw. A screen that reads the match row and not the bracket can show a pairing that is no longer true.
**Detail:** The bracket hides such a match (`components/tournaments/Bracket.tsx:19`). It cannot start (`lib/db/matchStore.ts:112`) and cannot get a walk-over (`lib/db/knockout.ts:95`). The row gets the right teams when both are known again (`lib/db/knockout.ts:32`, test `lib/db/knockout.test.ts:95-103`). The behaviour comes from 018. The match lists were not read.
**Fix:** None needed for this change.

## Requirements

- **SR-33: met.**

| Rule | Status | Code and test |
|---|---|---|
| Reads the tournament, draw and matches inside its own transaction | Met | `lib/db/knockout.ts:66-69`; `loadTournament` joins the outer transaction (`lib/db/tournaments.ts:57`). |
| Refuses an archived tournament | Met | `lib/db/knockout.ts:68`. Test `lib/db/knockout.test.ts:124-125`. |
| Refuses when there is no draw | Met | `lib/db/knockout.ts:70`. Test `:121-122`; league without seeds `:126-128`. |
| Refuses when a match has started or has a result | Met | `lib/db/knockout.ts:71`. Tests `:113-115` (walk-over), `:117-118` (live). |
| Refuses a team that is not in the draw | Met | `lib/db/knockout.ts:70`. Test `:107`. |
| Refuses the same team twice | Met | `lib/db/knockout.ts:70`. Test `:107`. |
| Refuses two teams that play each other | Met, by the places of the bracket, in both orders | `lib/db/knockout.ts:73`. Test `:108`. |
| A refused or failed swap writes nothing | Met | All checks are before the first write, and all writes are in one transaction. `refused()` compares the rows and the outbox count (`:22-30`). Failed write after the seeds: `:109-112`. |

- **SR-32: still met.** The swap changes only seeds, and the teams of matches come from `bracket()` through `fillBracket` (`lib/db/knockout.ts:26-34`). The setup cannot change them (`lib/db/matchStore.ts:111`). A setup that is open in another tab for a changed match is refused by the same line (general test `lib/db/knockout.test.ts:211`; there is no test with a swap). The WARN of 018 is closed: `saveAction` now refuses a scheduled match (`lib/db/matchStore.ts:130`, test `:222-225`).
- **SR-16: met.** Team names are React text in the options (`components/tournaments/SwapTeams.tsx:20`). The two changed components have no `dangerouslySetInnerHTML`. `e2e/knockout.spec.ts:80` uses a name written as an image tag, `:111` checks that no image is made, and `:97` checks that nothing is cut off with the long name.

## Answers: can a wrong draw be stored?

- **By a team that is not in the draw, or one team twice:** no.
- **After a match has started or has a result:** no. The check and the writes are in the same transaction, so a start in another tab comes before or after the swap, not between.
- **By a failed write:** no. Everything is rolled back.
- **By a form that is out of date:** yes, a draw that the user did not mean (WARN). It keeps all rules.
- **By stored seeds with gaps:** not today (NOTE).

## Other checks

- **Nothing personal is logged:** `FixtureList` logs the tournament id and the error. The errors read here have ids and match numbers, not team names.
- **Offline:** the swap is tested with the network off (`e2e/offline.spec.ts:98-106`).
- **Secrets:** none seen in the files read.
- **New dependencies:** none seen in the imports of the changed files. `package.json` was not read.

## What change 005 (sync server) must check again

1. Seeds are 1 to n, each number once.
2. Seeds change only while no match has started or has a result, also when two offline devices send changes in a different order.
3. A swap arrives complete: both seeds and the changed matches, or nothing.
4. The teams of each match follow from the seeds and the results.

## Verdict Rationale

APPROVED_WITH_NOTES. SR-33 is met, and SR-32 and SR-16 still hold. No path in this change lets another person read or change data, run code or take over an account. The one warning needs two tabs of the same user: an old form can change the draw again. The three notes are hardening, mostly for the time when a second writer exists.

## After the review

- WARN (an old form changes the draw): fixed in 9033d0a. `swapTeams` gets the draw that the form saw and refuses when it is different (unit + e2e).
- NOTE (format is not checked): fixed in 9033d0a.
- NOTE (seeds 1 to n): written for 005 in `design.md`.
- NOTE (a waiting match keeps old teams): accepted in 018.
