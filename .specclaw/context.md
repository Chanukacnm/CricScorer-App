# Project Context

_Last updated: 2026-12-24 (change 001-full-cricket-platform)._

## Architecture Overview

CricScorer is an offline-first cricket scoring web app. Next.js 16 App Router, React 19, TypeScript. Hosted on Vercel.

- `lib/domain/`: pure code. Scoring engine, types and zod schemas. Every number shown to the user is computed here.
- `lib/db/`: IndexedDB through Dexie. Repositories, outbox, images, the move of the old `cricscorer.v1` match, and `matchSaver.ts` (saves a match in order).
- `app/` and `components/`: static pages. Record ids are in the query string (`/match?id=`), so the service worker can save every page.
- `public/sw.js`: saves pages, icons and build files, with one cache per build.
- No server code or login yet. They come with change 005.

## Coding Style & Conventions

- Unit tests are next to the code (`*.test.ts`, Vitest). Browser tests are in `e2e/` (Playwright, 375 px and 1280 px).
- `npm run check` runs the typecheck and the bundle, secrets and raw HTML checks. Run it after `npm run build`.
- Every PR needs unit and browser test proof (`pr.test_policy: both`).

## Key Patterns

- Every write goes through `lib/db/repo.ts`, which validates with the shared zod schemas and adds an outbox row.
- Match events are append-only. Undo sets `deletedAt` on the last live event.
- Forms use the same schema rules as the save, so the form never accepts what the save refuses.
- Work that writes several rows runs in one Dexie transaction.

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

- 2026-12-24: The platform plan was split into changes 001–005, one per milestone. 002–005 are built as smaller PRs.
- 2026-12-24: Size waiver for M1 only.
- 2026-12-20: Links to matches and tournaments will be public but not listed. The creator and invited co-admins can edit.
