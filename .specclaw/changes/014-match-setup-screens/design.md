# Design: Match setup screens

**Change:** 014-match-setup-screens

Split from 007 on 2026-12-26, by the rule in `002-match-scoring-v2/design.md` (Risks): both parts together are about 520 changed lines, over the 400-line cap. The approved shared design is in `../002-match-scoring-v2/design.md`, and the save path and step checks are in `../007-match-setup/design.md`.

- `Wizard.tsx` holds what the user typed for all three steps, so Back and errors lose nothing. The steps only show and change it.
- New team and new player use the forms of the Teams and Players pages.
- A player who left the squad after being chosen is dropped from the XI before the checks.
- A `scheduled` match opens in the wizard at the playing XI step.
- **Test config:** Vitest did not collect `components/**/*.test.ts`, so `draft.test.ts` of 007 was never run before its merge. Now all `.test.ts` and `.test.tsx` files run. Its tests passed on the first run.
- **New dependencies:** none.
