# Code Review Report: 018-knockout

**Reviewed:** 2026-12-29
**Model:** Claude Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

10 findings: 0 BLOCK, 5 WARN, 5 NOTE.

I found no wrong winner, wrong place or wrong bye, and no way that the app stores a broken bracket. Checked by reading the code: seed order and byes, the next place (`round + 1`, `slot >> 1`), Undo, tie, walk-over, the stale next match, and the Dexie table list of each transaction (none is missing a table). The league path (`makeFixtures`, round list, `run`/`close`) works as before. `lib/db/knockout.test.ts` and `lib/domain/bracket.test.ts` pass (45 of 45). I did not run the other tests, a build, the dev server or Playwright, so the two layout findings are from the CSS only. I checked the first WARN with a small temporary vitest file outside the repo. No file in the repo was changed, except this report.

## Findings

### [WARN] components/tournaments/Bracket.tsx:53 with components/tournaments/FixtureList.tsx:58 - "The bracket is broken" error appears on each first draw
**Problem:** The draw comes from one live query (`useTournament`, in the page). The matches come from another (`useMatches`, in the list). After `makeDraw`, the matches arrive first. For one render, `bracket()` gets the old draw with the new matches.
**Failing case:** The user taps "Make the draw". The page shows the red alert "The bracket cannot be shown, because its record is broken. The draw needs 2 or more different teams.", writes a `console.error`, and then shows the bracket. A screen reader can read the alert aloud. In my check with 2, 8 and 32 teams, the matches query answered first every time. A new draw after a change of teams can do the same with the old, shorter draw ("A match has no place in the bracket").
**Fix:** Read the draw and the matches in one live query, or return both from `loadTournament` in one transaction. Add an e2e or unit check that no alert and no console error appears during a draw.

### [WARN] components/tournaments/Bracket.tsx:23 and :32 - The walk-over question stays open after a refused choice, also for a started match
**Problem:** `asking` is set to false only by `close` of the card. On an error, `run` calls `close` of `FixtureList`, not of the card. The question also does not check `m.status`.
**Failing case:** Tab 1 opens "Walk-over" for match 1. Tab 2 starts match 1. In tab 1 the question stays (live query). The user taps a team. The save is refused, but the card still asks "One team does not play. Who goes through?" for a live match, and the "Resume" link is hidden. Each further tap is refused again, until "Cancel".
**Fix:** Show the question only when `m.status === 'scheduled'` or for an open tie: `(asking && m.status === 'scheduled') || (tie && p.winner === null)`.

### [WARN] app/match/page.tsx:52 and app/globals.css:43,66 - A long team name is cut off at 375 px
**Problem:** `h2` and `.hint` have no `overflow-wrap`. `body` has `overflow-x:clip`, so the text that is too wide is cut off and cannot be scrolled to.
**Failing case:** A team name of 40 letters with no space (allowed by `teamSchema`). Its walk-over page shows it in a 26 px `h2`, which is much wider than 343 px. The line "Winner of the tournament: ..." (Bracket.tsx) does the same with wide letters. AC-121 asks for no cut or sideways scroll with such names.
**Fix:** Add `overflow-wrap:anywhere` to `h2` and `.hint`.

### [WARN] e2e/knockout.spec.ts:50 and :72 - The 375 px check does not cover the risky states of AC-121
**Problem:** The check runs only on the open bracket. It does not run with the walk-over or tie question open (buttons with long names), with the winner line, or on the walk-over page. Because of `body{overflow-x:clip}`, a `scrollWidth` check on `html` can also pass while text is cut off (not verified in a browser).
**Fix:** Use one name of 40 wide letters. For each state above, check that the right edge of the name element is inside the viewport (`boundingBox`).

### [WARN] lib/db/knockout.test.ts:133 - "Nobody moves on" for an archived tournament is not tested
**Problem:** The test archives the tournament and finishes the final. A final has no next match, so the test passes also when `fillBracket` ignores the archive.
**Failing case:** A change removes `if (!found) return;` (knockout.ts:25) or makes `read` work for archived tournaments. All tests still pass.
**Fix:** Archive while a semi-final is live, finish it, and check that no new match was made.

### [NOTE] components/tournaments/TournamentForm.tsx:95 - A change of format resets the points of a league
**Problem:** Any change of the format sets the points to 2, 1, 1.
**Failing case:** Edit a league with 3, 1, 1 (no fixtures). Choose Knockout, then League again, and save. The points are now 2, 1, 1. The fields show it, but the user did not type it.
**Suggestion:** Reset only when the new format is `knockout`, and on the way back use `t?.pointsWin` and the others. Or reset only a value that is not valid.

### [NOTE] components/match-setup/TeamStep.tsx:20 - The setup of an undecided match shows the old teams
**Problem:** After Undo of an earlier result, `/match?id=` of the next match (back button or saved link) still shows the old teams with "The draw sets the teams". The user can fill all 3 steps. "Start match" is then refused.
**Suggestion:** Say in step 1 that the teams are not decided yet. No data is wrong.

### [NOTE] lib/db/tournaments.ts:100 - The message for a walk-over says "A match has started"
**Problem:** `removeFixtures` refuses a knockout with a walk-over with "A match has started, so the fixtures cannot be removed." No match started. The button is hidden, so only a second open tab shows this.
**Suggestion:** "A match has started or has a result, so the fixtures cannot be removed."

### [NOTE] e2e/knockout.spec.ts - Parts of the "unit + e2e" criteria have only a unit test
**Problem:** No browser test for: the format cannot change while there are fixtures (AC-116); "Remove all fixtures" is gone after the first start (AC-117); the next match keeps date and ground and cannot start after Undo (AC-119). No test covers a refused walk-over in the page (see the second WARN). No unit test changes the winner by Undo and a new outright result (the change of teams is tested only through `chooseWinner`).

### [NOTE] lib/domain/schemas.ts:129 - `through` has no schema test
**Problem:** `tasks.md` (T58) lists `lib/domain/schemas.test.ts`, but it did not change. The field is covered only through the store tests. For 005, the server must also check that `through` is a team of the match (already written in `security-requirements.md`).

## Verdict Rationale

There is no BLOCK finding. The bracket rules, byes, Undo, tie and walk-over are correct in the store code, and each refused action writes nothing. The WARN items are about what the user sees (a false error on each draw, a question that stays open, long names cut off) and two weak tests. All are small fixes, and the first three are best done in this PR. AC-41 and AC-42 were not checked by this review.
