# M1 live check (start condition AC-42 of this change)

**Date:** 2026-12-24 / 25
**Site:** https://cricscorer-neon.vercel.app
**Code:** `main` at `c96ae27` (PR #1 and PR #2 merged). App code is the same as the verified commit `1c19a8b`.
**Result:** M1 is live and its main flow works.

- All pages and `/sw.js` answer 200. CSP, HSTS, nosniff and Referrer-Policy headers are present.
- All 72 browser tests were run against the live site, 36 at 375 px and 36 at 1280 px. First run: 69 passed, 3 failed.
  - Offline restart test (both sizes): every check passed, but Chrome needed more than 45 s to close, so the 150 s limit was reached. Run again alone: passed on both sizes.
  - "Unknown match id" (375 px): the page still showed "Loading match" after 5 s. Run again 20 times: passed 20 of 20. The app files had loaded, so the likely cause is slow browser storage on a very busy computer. This is not proven. Look at it again if it comes back.
