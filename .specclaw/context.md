# Project Context

_Last updated: 2026-12-30 (change 008-wicket-and-ball-details)._

## Architecture Overview

CricScorer is an offline-first cricket scoring web app. Next.js 16 App Router, React 19, TypeScript. Hosted on Vercel.

- `lib/domain/`: pure code. Scoring engine, types and zod schemas. Every number shown to the user is computed here. `engine.ts` (replay and figures, by player id) and `actions.ts` (what a scorer may do) are the engine the scoring screen uses; `scoring.ts` is the old one, still used by New match, the sample match and the move of old data, and deleted in 013.
- `lib/db/`: IndexedDB through Dexie. Repositories, outbox, images, the move of the old `cricscorer.v1` match, `matchStore.ts` (loads a match, saves or undoes one action) and `matchSaver.ts` (saves the actions in order).
- `app/` and `components/`: static pages. Record ids are in the query string (`/match?id=`), so the service worker can save every page.
- `public/sw.js`: saves pages, icons and build files, with one cache per build.
- No server code or login yet. They come with change 005.

## Coding Style & Conventions

- Unit tests are next to the code (`*.test.ts`, Vitest). Browser tests are in `e2e/` (Playwright, 375 px and 1280 px).
- `npm run check` runs the typecheck and the bundle, secrets and raw HTML checks. Run it after `npm run build`.
- Every PR needs unit and browser test proof (`pr.test_policy: both`).

## Key Patterns

- A tournament and its team links are saved only with `saveTournament` in `lib/db/tournaments.ts`: all of it, or nothing. Its rules run on the device, so the sync server (005) must check them again.
- A fixture is a scheduled match with a `tournamentId`. `makeFixtures` and `removeFixtures` in `lib/db/tournaments.ts` write all of them, or nothing. While there are fixtures, the teams, overs and ball type of the tournament cannot change.
- The points table is never stored. `saveAction` keeps the innings and player figures of a finished match in `meta` (`figures:<matchId>`). Raise `FIGURES_VERSION` in `matchStore.ts` when the replay, the result, the net run rate or the player figures change; `keepFigures` then replays old matches once.
- The leaders of a tournament (`lib/domain/leaders.ts`) have one table of rules, `LEADER_LISTS`. The points table and the leaders go through the matches with `countMatches`, which stops at a broken match.
- The bracket of a knockout is worked out by `lib/domain/bracket.ts` from the `seed` of the teams and the results. After any change of a result call `fillBracket` in `lib/db/knockout.ts` in the same transaction. A result cannot change after the next match has started (`assertNextNotStarted`). `swapTeams` changes the seeds of two teams; it needs the draw that the user saw.
- `loadTournament` gives `groups`: the team ids of each group. A league is one group with all teams. The knockout after groups comes from the tables (`makeKnockout` in `lib/db/groups.ts`). While it exists, group results and points rules are locked (`assertCanChange`).
- A new page must be added to `ROUTES` in `public/sw.js`, or it does not open offline.
- Every write goes through `lib/db/repo.ts`, which validates with the shared zod schemas and adds an outbox row.
- A match setup is saved only with `saveSetup`; `assertMatchRules` in `repo.ts` refuses wrong teams, players and toss.
- Match events are append-only. Undo sets `deletedAt` on the last live event.
- The wicket rules are in one table in `lib/domain/actions.ts` (`wicketsOn`, `FIELDED`, `refuseWicket`). The panel, `playBall` and `saveAction` use it; replay does not refuse. The replay works out the free hit (`Innings.free`, and `Ball.free` for each ball), and `saveAction` checks new balls with it.
- Scoring rules are checked when an action is made, not on replay, so old stored matches always open. Replay throws `MatchDataError` (match id, event `seq`) only for events that cannot be applied.
- Version 1 stores "new batter, then swap" as two `batter_in` events. Replay must keep accepting that.
- Forms use the same schema rules as the save, so the form never accepts what the save refuses.
- Work that writes several rows runs in one Dexie transaction.
- A tap saves only its own events, through `saveAction`. Never delete or change a stored event except by Undo.

## Technology Decisions

- **Dexie:** schema versions, transactions and live queries on IndexedDB.
- **zod:** one schema set for the old data move, local saves and, later, `/api/sync`. It runs in `jitless` mode because the CSP forbids `unsafe-eval`.
- **Supabase** (change 005): Postgres, magic link login and realtime. The app never uses the service-role key.

## Constraints

- No silent defaults for runs, wickets, overs, points or results. Fail with a clear error.
- No fallback to `localStorage` when IndexedDB is not available.
- No `dangerouslySetInnerHTML` and no secrets in the repo. The repo is public.
- The service worker never saves `/api/*`, requests with `Authorization`, non-GET or cross-origin requests.
- A milestone starts only after the one before is deployed and checked on the live site.

## Recent Decisions

- 2026-12-31: Change 011: innings 3 and later are super overs (`Innings.so` is the number, 0 for the main innings). The points table, leaders and career read the main innings only; the result names the super over winner. A super over cannot be stopped, only undone back to the tie.
- 2026-12-31: Change 010: overs belong to an innings (`Innings.overs`), and only `target(s)` gives the target. No DLS: the scorer keeps the target or types one. After a cut of the 2nd innings, net run rate uses the target less 1 over those overs. A stopped match has the status `abandoned`, and its result comes from its events.
- 2026-12-31: Change 009: penalties and retirements are marks between the balls (`Innings.marks`), never balls. Only `endIfDone` in the engine closes an innings. The new event kind `innings_end` is accepted only when nobody but retired hurt batters is left.
- 2026-12-31: Change 008: free hits are used in every match, with no setting. The note and the "All run, no boundary" switch are chosen before the ball, because a stored ball never changes.
- 2026-12-30: Change 023: `loadCareer` gives the finished matches of a player, and the page filters them in memory (`filterKeys` in `lib/domain/career.ts`). The time of the first ball is kept with the figures (`at`). The three statistics changes are done.
- 2026-12-30: Change 004: the career record is worked out from the finished matches each time and is never stored. Inside a Dexie transaction, await our own async functions through `inside` (`lib/db/schema.ts`), or a read can fail with "Transaction committed too early".
- 2026-12-30: The user approved player statistics as 3 small PRs (`004-player-stats/split-plan.md`): 022 fielders, 004 career table, 023 filters and last 10 innings.
- 2026-12-26: The user approved the tournament split into 7 small PRs (`003-tournaments/split-plan.md`): 015, 003, 016 to 020.
- 2026-12-26: The user chose the order: match setup (007, 014), tournaments (003), player stats (004), then the scoring extras (008 to 013).
- 2026-12-25: M2 is nine small changes (002, 006 to 013). The old and new engines are compared on 200 random matches until 013 removes the old one.
- 2026-12-25: A fielder is never guessed. Only for a stumping the wicket panel offers the stored keeper first.
- 2026-12-24: The platform plan was split into changes 001–005, one per milestone. 002–005 are built as smaller PRs.
- 2026-12-24: Size waiver for M1 only.
- 2026-12-20: Links to matches and tournaments will be public but not listed. The creator and invited co-admins can edit.
