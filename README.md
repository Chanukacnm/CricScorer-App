# CricScorer — Best for offline scoring

Ball-by-ball cricket scoring web app. Works without internet after the first visit.

Live: https://cricscorer-neon.vercel.app

## Features

- Live scoreboard: score, overs, current run rate, projected score, target, runs needed and required run rate.
- Scoring pad: 0–6 runs, wide, no ball, bye, leg bye, wicket (bowled, caught, LBW, run out, stumped, hit wicket), undo, swap strike.
- Rules handled for you: strike change on odd runs and at over end, new bowler each over (no back-to-back overs, over quota), next batter after a wicket, innings end and match result.
- Scorecard: batting with dismissals, extras, did not bat, fall of wickets, bowling figures, copy as text.
- Overs: runs-per-over (Manhattan) chart and ball-by-ball list.
- Offline: service worker caches the app; the match is saved in the browser (`localStorage`).
- Keyboard shortcuts on the Live tab: `0`–`6` runs, `w` wicket, `u` undo.

## Tech

Next.js (App Router) + React + TypeScript. Scoring logic is pure functions in `lib/scoring.ts`, tested with Vitest.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run typecheck
npm run build
```

The service worker only registers in a production build (`npm run build && npm start`).

## Deploy

```bash
vercel --prod
```
