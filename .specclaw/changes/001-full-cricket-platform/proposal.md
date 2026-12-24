# Proposal: Data foundation, navigation, teams and players (M1)

**Created:** 2026-12-20
**Status:** ✅ Approved

## Problem

CricScorer today scores only one match at a time. Teams and players are typed again for every match, and the match is stored only in one browser (`localStorage`). Nothing links matches together, so there are no tournaments, no points table and no career stats. Nobody else can follow a match while it is scored.

Club and street cricket organisers need one tool to manage teams, run a tournament from fixtures to final, score each ball even with no signal at the ground, and share live scores and stats. Scoring apps such as Stumps do this. CricScorer must reach the same feature level, with its own design and branding.

## Proposed Solution

Grow CricScorer into an **offline-first platform with online sync**:

1. **Local database on the device.** Replace the single `localStorage` match with IndexedDB (a database inside the browser). It holds teams, players, tournaments and matches. Every screen reads from here, so the whole app works with no internet.
2. **Cloud sync and login.** Add a hosted Postgres database with login (recommended: Supabase, see Open Questions). When online, the device pushes its changes and pulls changes from the user's other devices. A ball is an append-only event with its own id, so syncing balls cannot double-count or lose runs.
3. **Live follow by link.** Each match gets a public read-only link. Viewers see the score update live, without login.
4. **Teams and player profiles.** Teams with logo and short name. Players with name, role (batter, bowler, all-rounder, wicket-keeper), batting hand, bowling style, jersey number and photo. A player can play for more than one team.
5. **Better match scoring.** Built on the existing pure `lib/scoring.ts` event model:
   - Match setup: pick teams, overs, ball type, ground, date. Toss winner and decision.
   - Playing XI from the squad, captain and wicket-keeper.
   - Fielder name for caught, run out and stumped. Caught and bowled, caught behind.
   - Retired hurt and retired out. Penalty runs. Overthrows.
   - Overs reduction during a match (rain), with a revised target entered by the scorer. The app does not calculate DLS.
   - Super over when a match is tied.
   - Commentary text per ball. Shareable scorecard.
6. **Tournaments.**
   - Formats: league (round robin, single or double), knockout, and groups followed by knockout.
   - Auto fixture generator, editable date, time and ground.
   - Points table with played, won, lost, tied, no result, points and NRR (net run rate), with custom points for win, tie and no result.
   - Knockout bracket view that fills in as matches finish.
   - Tournament leaderboards: most runs, most wickets, highest score, best bowling, most sixes.
7. **Player stats and career records.** Computed from all completed matches: matches, innings, runs, balls, average, strike rate, highest score, 50s, 100s, 4s, 6s; overs, wickets, economy, bowling average, best figures, 3-wicket and 5-wicket hauls; catches, run outs and stumpings. Filter by tournament and by team.

The existing single-match data is moved into the new database on first load, so current users lose nothing.

## Scope

### In Scope
- IndexedDB local store and a one-time move of the existing `cricscorer.v1` match.
- Hosted database, email login (magic link or password), and two-way sync with conflict rules.
- Public live-follow link per match, updating in real time.
- Teams and players: create, edit, archive, search, photo upload.
- All scoring features listed in item 5, including toss, playing XI, fielders, retirements, penalty runs, overs reduction and super over.
- Tournaments: league, knockout and groups + knockout; fixtures; points table with NRR; bracket; leaderboards.
- Player career stats and tournament stats.
- New navigation: Home (my matches), Matches, Tournaments, Teams, Players, Profile.
- Unit tests for scoring, NRR, fixtures and stats; end-to-end tests for main flows; offline test.
- Same offline service worker approach, extended to the new routes.

### Out of Scope
- Live video streaming and score overlays (later phase, needs a paid video service).
- Push notifications, chat, social feed, follows and likes.
- DLS / DLS-Stern target calculation (scorer enters a revised target by hand).
- Payments, paid plans, ads.
- Native iOS / Android apps (the web app stays installable as a PWA).
- Ball-tracking, wagon wheel and pitch map (can be added later on the same event model).
- Multiple scorers editing the same match at the same time (one scorer per match; others view).

## Impact

- **Size:** architectural (new data layer, cloud backend, sync protocol and several new subsystems that later features depend on)
- **Files affected:** about 70–90 (estimated)
- **Complexity:** large
- **Risk:** high — offline sync conflicts, data move from the old format, and hosting a backend for the first time

Planned delivery in five milestones, each one deployable and tested before the next:
1. **M1 Data foundation** — IndexedDB store, data move, new navigation, teams and players (offline only).
2. **M2 Match scoring v2** — match setup, toss, playing XI, fielders, retirements, penalty runs, overs reduction, super over.
3. **M3 Tournaments** — formats, fixtures, points table with NRR, bracket, leaderboards.
4. **M4 Stats** — career and tournament stats.
5. **M5 Online** — login, cloud sync, live-follow link.

## Open Questions

1. **Backend provider.** Recommended: **Supabase** (Postgres + login + real-time updates, free tier, works well with Vercel). Alternatives: Firebase (Firestore) or Vercel Postgres + a custom real-time service. Please confirm Supabase. You will need to create the Supabase project yourself and give the keys through Vercel environment variables. I will never type keys into a page.
2. **Who can edit a tournament?** Proposed: the creator plus invited co-admins (by email). Everyone else is read-only. Confirm?
3. **Public by default?** Proposed: matches and tournaments get a public read-only link, but are not listed or searchable by others. Confirm?
4. **Login method.** Proposed: email magic link (no password). Add Google sign-in too?
5. **One change or five?** Proposed: keep this as one SpecClaw change built in the five milestones above, with one PR per milestone. Or split into five separate changes (001–005) for smaller reviews. Which do you prefer?
6. **Name check.** "CricScorer" may already be used by other cricket apps. Do you want a quick name check before more branding work? (Not a legal check.)

**Decisions (2026-12-20, approved "as proposed"):** 1 Supabase. 2 Creator + invited co-admins edit, others read-only. 3 Public read-only link, not listed or searchable. 4 Email magic link only. 5 One change, one PR per milestone (M1–M5). 6 Quick name check before more branding work.

**Split (2026-12-24, asked by the user):** decision 5 is changed. This change now covers M1 only. The text above describes the whole platform and stays as the shared plan. M2 is `002-match-scoring-v2`, M3 is `003-tournaments`, M4 is `004-player-stats`, M5 is `005-online-sync`.

Size waiver: approved by the user on 2026-12-24 for M1 only. The work was already built and reviewed as one piece. M2–M5 are planned as smaller PRs.

---

**To proceed:** Review this proposal and approve to begin planning.
