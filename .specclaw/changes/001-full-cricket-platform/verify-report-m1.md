# M1 verification (Wave 1, T1-T9)

**M1 result:** PARTIAL (only the deploy and parts that belong to later milestones are left)

This is evidence for one milestone. It is not the official SpecClaw verify: `specclaw-validate-change verify` exits 1 because T10-T32 are not built. The change phase is not set to verified, and there is no `verify-report.md`.

## Commands (final code)
- `npm test`: exit 0, 79 passed
- `npm run build`: exit 0
- `npm run check` (typecheck, bundle, secrets): exit 0
- `npx playwright test --retries=0`: mobile 35 passed, desktop 35 passed
- Size cap: FAIL. About 3719 production lines, cap 400, no waiver.

## Acceptance criteria named by Wave 1
| AC | Result | Reason |
|---|---|---|
| 2, 3, 4, 5, 6, 7, 8, 40, 41, 47, 56, 58, 62 | MET | e2e for 2 and 40 made stronger after the first review |
| 1 | PARTIAL | Tournament e2e needs the M3 screen |
| 11 | PARTIAL | Move to player ids is T10 (M2) |
| 42 | NOT MET | M1 is not deployed yet |
| 57 | PARTIAL | Cache rules proved in e2e/sw-rules.spec.ts; sign-in part is M5 |
| 59 | PARTIAL | Sync path is M5 |

## Reviews
- First code review: CHANGES_REQUESTED (3 BLOCK, 8 WARN), see review-report-m1.md.
- Review of the fixes: 1 new BLOCK and 1 WARN found and fixed. Second check: APPROVED_WITH_NOTES, see review-report-m1-fixes.md.
- InfoSec: APPROVED_WITH_NOTES. Its 3 WARN are fixed.

## Notes left open
- N4: after `logout` clears the cache, offline mode returns only with the next deploy. Logout is not used before M5; fix it there.
- N5: after a failed update the label still says "works offline" (the older version does work).
- F4: app/error.tsx is only weakly tested.
- F5: a team or player renamed in another tab does not change in an open scorer.
- F7: non-Latin font files are not saved for offline use; the system font is used.
- F8: leaving the match page inside the app before a failed save ends shows no message.
