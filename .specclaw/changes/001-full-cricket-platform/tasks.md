# Tasks: Data foundation, navigation, teams and players (M1)

**Change:** 001-full-cricket-platform
**Created:** 2026-12-20
**Total Tasks:** 9

## Summary

One wave, one PR. Tasks T10–T32 were moved to changes 002–005 on 2026-12-24. Every task carries its own tests.

Context = start-up and files read (from `specclaw-budget estimate`) + expected diff at about 60 tokens a line.

## Tasks

### Wave 1 — M1 Data foundation, navigation, teams and players

- [x] `T1` — Tooling: Vitest (jsdom + fake-indexeddb), Playwright, new dependencies, bundle and secrets checks (AC-41, AC-47, AC-62)
  - Files: package.json, vitest.config.ts, playwright.config.ts, scripts/check-bundle.mjs, scripts/check-secrets.mjs, .gitignore
  - Estimate: small
  - Kind: config
  - Context: 39000
  - Notes: add dexie, dexie-react-hooks, zod; dev fake-indexeddb, @playwright/test, jsdom. Scripts: test, e2e, check (typecheck + bundle + secrets). Each dependency's reason is in design.md.

- [x] `T2` — Domain types and zod schemas; move scoring engine to lib/domain with no behaviour change (AC-59)
  - Files: lib/domain/types.ts, lib/domain/schemas.ts, lib/domain/scoring.ts, lib/domain/scoring.test.ts, lib/scoring.ts, lib/scoring.test.ts, lib/domain/schemas.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 57000
  - Depends: T1
  - Notes: lib/scoring.ts re-exports from lib/domain/scoring.ts until T16 removes it. Schemas cover every entity and event kind in design.md, with string caps and enums.

- [x] `T3` — Dexie database, repositories, outbox and live-query hooks (AC-1)
  - Files: lib/db/schema.ts, lib/db/repo.ts, lib/db/hooks.ts, lib/db/repo.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T2
  - Notes: every write validates with schemas.ts, bumps rev/updated_at, and appends to outbox. IndexedDB unavailable → throws `StorageUnavailableError` (no localStorage fallback).

- [x] `T4` — Legacy cricscorer.v1 move into IndexedDB (AC-2, AC-3, AC-59)
  - Files: lib/db/legacy.ts, lib/db/legacy.test.ts
  - Estimate: medium
  - Kind: backend
  - Context: 53000
  - Depends: T3
  - Notes: test uses the real sampleMatch() output and a corrupt value; key renamed only after a successful write.

- [x] `T5` — Image crop and resize to ≤512 px WebP/JPEG under 300 KB, type allow-list (AC-7)
  - Files: lib/db/images.ts, lib/db/images.test.ts
  - Estimate: small
  - Kind: backend
  - Context: 38000
  - Depends: T3
  - Notes: magic-byte check for PNG/JPEG/WebP on the device too; GIF, SVG, PDF refused.

- [x] `T6` — App shell: navigation, header status, home page, current scorer moved to /match reading and writing IndexedDB (AC-8, AC-1)
  - Files: app/layout.tsx, app/page.tsx, app/globals.css, app/match/page.tsx, components/nav/AppNav.tsx, components/nav/Header.tsx, components/scoring/Scorer.tsx, components/scoring/Pad.tsx, components/scoring/Board.tsx, components/scoring/Side.tsx, components/scoring/Scorecard.tsx, components/scoring/OversView.tsx, components/scoring/Chip.tsx, components/OfflineStatus.tsx, e2e/shell.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 59000
  - Depends: T3, T4
  - Notes: moves existing components into components/scoring/; legacy move runs once on app start with an error banner on failure.

- [x] `T7` — Teams list, team page and squad management (AC-4, AC-6, AC-58)
  - Files: app/teams/page.tsx, app/team/page.tsx, components/teams/TeamForm.tsx, components/teams/TeamList.tsx, components/teams/Squad.tsx, components/ui/ImagePicker.tsx, components/ui/SearchBox.tsx, e2e/teams.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T5, T6

- [x] `T8` — Players list and player profile form (AC-5, AC-7)
  - Files: app/players/page.tsx, app/player/page.tsx, components/players/PlayerForm.tsx, components/players/PlayerList.tsx, e2e/players.spec.ts
  - Estimate: medium
  - Kind: frontend
  - Context: 53000
  - Depends: T7

- [x] `T9` — Security headers and service worker rules; offline e2e (AC-56, AC-57, AC-40)
  - Files: next.config.mjs, public/sw.js, components/OfflineStatus.tsx, e2e/offline.spec.ts, e2e/security-headers.spec.ts
  - Estimate: medium
  - Kind: config
  - Context: 55000
  - Depends: T6, T7, T8
  - Notes: CSP without Supabase origins yet (added in T32). SW: pages network-first with cache fallback for every static route, /_next/static cache-first, skip non-GET, /api/*, Authorization and cross-origin; `logout` message clears caches. After merge: `vercel --prod` and check the live URL.

---

## Legend

- `[ ]` Pending
- `[~]` In Progress
- `[x]` Complete
- `[!]` Failed
- `[>]` Deferred — correctly blocked on a sibling change, not incomplete through any fault of its own; excluded from the incomplete-task count that gates `verify`

Each task lists Files, Estimate, Kind (picks the build agent), Context (token budget, split when over 60000), and optional Depends and Notes.
