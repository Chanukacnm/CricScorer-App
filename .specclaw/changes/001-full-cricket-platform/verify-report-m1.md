# M1 verification (Wave 1, T1-T9)

**M1 result:** PARTIAL

This is evidence for one milestone. It is not the official SpecClaw verify: `specclaw-validate-change verify` exits 1 because T10-T32 are not built. The change phase is not set to verified, and there is no `verify-report.md`.

## Commands (after the fixes below)
- `npm test`: exit 0, 71 passed
- `npm run build`: exit 0
- `npm run check` (typecheck, bundle, secrets): exit 0
- `npx playwright test --retries=0`: mobile 28 passed, desktop 28 passed (run as two halves against one server)
- `npm audit --omit=dev`: 0 vulnerabilities
- `specclaw-verify size`: exit 1. FAIL: 4338 production lines before the fixes, cap 400, no waiver.

## Acceptance criteria named by Wave 1
| AC | Result | Reason |
|---|---|---|
| 3, 4, 5, 6, 7, 8, 47, 56, 58, 62 | MET | See review-report-m1.md |
| 41 | MET | Commands above |
| 1 | PARTIAL | Tournament e2e needs the M3 screen |
| 2 | PARTIAL | Unit test is strong; e2e does not compare score, scorecard and overs |
| 11 | PARTIAL | Move to player ids is T10 (M2) |
| 40 | PARTIAL | Offline e2e scores one ball, not a full match; /team and /player not opened offline |
| 42 | NOT MET | M1 is not deployed yet |
| 57 | PARTIAL | Rules exist in sw.js, but the /api and cross-origin checks cannot fail; sign-in part is M5 |
| 59 | PARTIAL | Sync path is M5 |

## Reviews
- **Code review:** CHANGES_REQUESTED, 3 BLOCK, 8 WARN, 6 NOTE. This also covers the post-build review, which was not run when the build was finalized.
- **InfoSec review:** APPROVED_WITH_NOTES, 0 BLOCK, 3 WARN, 5 NOTE; no applicable requirement unmet.

## Fixed after the review (checked by tests, not reviewed again)
- B1, W5: a second match with a used team name failed. Teams and squad players with the same name are now reused.
- B2: syncLegacyMatch saves in one transaction. The new test fails without it.
- B3: the toss is stored as null, not invented.
- W1, N2: a newer old-version save is moved too, and two tabs cannot move the same save twice.
- players.spec.ts: one test failed once in this run because a click could hit the list row again. Fixed; 20 of 20 repeats passed.

## Still open
- W2: old saves with 1-character names, over 15 players, or two teams with one name are refused, and no screen can show them.
- W3: two tabs scoring one match can undo each other's balls.
- W4: closing the app right after a ball can lose that ball with no message (planned for T10).
- W6: no clear message when the browser blocks IndexedDB.
- W7: service worker cache name does not change per deploy, so offline users can get mixed versions.
- InfoSec: secret checks miss `sb_secret_` keys; service worker should cache from an allow-list; cache e2e cannot fail.
