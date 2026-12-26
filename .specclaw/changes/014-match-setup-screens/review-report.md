# Code Review Report: 014-match-setup-screens

**Reviewed:** 2026-12-26
**Model:** Claude Sonnet 5.6
**Verdict:** APPROVED_WITH_NOTES

## Summary

11 findings: 0 BLOCK, 6 WARN, 5 NOTE. This is a reading review only. No tests, build or browser were run.

## Findings

### [WARN] components/match-setup/Wizard.tsx:61 — Correctness
`else if (step === 'toss') void save('live');`
**Problem:** Start runs only the toss check. The team and XI checks are not run again.
- A match saved for later opens at the XI step (line 31). The team check is never run. If team A was archived after the save, the XI step still shows its name and squad, and Start makes a live match with an archived team (AC-72). Pressing Back instead shows "Choose a team" and refuses with "Choose both teams."
- The user is on the toss step. In another tab the captain of one side is archived or removed from the squad. `current` (line 24) clears the captain. Start still saves a live match with no captain or keeper (AC-9), because `saveSetup` and `assertMatchRules` accept null.

**Fix:** Before `save('live')`, run `problem` for `teams`, `xi` and `toss`. Show the first failing step with its message.

### [WARN] components/match-setup/Wizard.tsx:94 — Correctness (double tap)
`<button type="submit" className="btn pri" disabled={busy}>{step === 'teams' ? 'Next: playing XI' : ...`
**Problem:** The same button stays in place and becomes "Start match". A double tap on "Next: toss" sends the second tap to "Start match". If the toss is already filled (Back from the toss step, or a match saved from the toss step), the match starts at once. The setup cannot be changed after that. If the toss is empty, the user sees a toss error before doing anything.
**Fix:** Ignore the second click of a double click (`onClick={(e) => { if (e.detail > 1) e.preventDefault(); }}`). A `key` per step alone does not help, because the new button is at the same place.

### [WARN] components/match-setup/Wizard.tsx:88 — Correctness (silent value)
`setTeam={(k, id) => setSide(k, newSide(id))}`
**Problem:** The toss winner is stored as side `A` or `B`, not as a team. Changing a team keeps the toss. Saved match: Reds v Blues, Reds won the toss. The user changes Team 1 to Greens. The toss step now shows Greens as the toss winner, already selected. Nobody chose this.
**Fix:** In `setTeam`, also set `toss: ''` and `decision: ''`.

### [WARN] components/match-setup/Wizard.tsx:96 — Correctness (error text)
`onClick={() => { const msg = step === 'teams' ? why() : ''; if (msg) setErr(msg); else void save('scheduled'); }}`
**Problem:** On the XI step, a user can tap 16 players of a large squad and press Save for later. No check runs. The screen shows the raw schema error: "The match was not saved. Invalid matches row: xiA: Too big: expected array to have <=15 items".
**Fix:** Check the XI size before saving, and show "<team> can have at most 15 players."

### [WARN] components/match-setup/Wizard.tsx:79 — Accessibility (focus and announcement)
`if (adding) {` and line 43 `const show = (to: Step) => { setErr(''); setStep(to); };`
**Problem:**
- After Next, focus stays on the button at the bottom. The new step heading is not announced. On a phone the user can be in the middle or at the end of the XI step.
- New team and New player remove the pressed button. Focus goes to the page body, both on open and on return. The user loses their place.
- If the same error happens twice, `role="alert"` (line 91) is not announced again, because the text does not change. An old error also stays on screen after the user adds players.

**Fix:** Move focus to the step `h2` (`tabIndex={-1}`) on step change and on return from the form. Clear `err` when a button is pressed or a form is opened.

### [WARN] components/match-setup/Wizard.tsx:31 — Lost ability for live users
`const [step, setStep] = useState<Step>(match ? 'xi' : 'teams');` with `toDraft()` defaults
**Problem:** The deleted `components/Setup.tsx` could start a match with one tap (two teams, 11 players each, 10 overs). Now a new user must create 2 teams, then each player in a full form, then captain, keeper and toss. For 11 a side that is 22 player forms. Also, nothing is kept if the user reloads or opens another page during setup, except what "Save for later" stored. The default overs changed from 10 to 20.
**Note:** The load of the sample match is still on the Home page. This follows the spec, so it is a product decision. Tell the owner, or add a quicker way to add several players later.

### [NOTE] app/page.tsx:37 — Correctness (upcoming list)
`const next = matches?.filter(m => m.status === 'scheduled') ?? [];`
**Problem:** `listMatches` sorts newest start first, so the match furthest in the future is at the top. The card does not show the date or ground, so two fixtures of the same teams look the same. A match saved by mistake cannot be removed.
**Suggestion:** Reverse the order for upcoming matches and show `startsAt` on the card.

### [NOTE] components/match-setup/Wizard.tsx:21 — Correctness (silent drop)
`function current(s: SideDraft, squad: SquadEntry[] | undefined): SideDraft {`
**Problem:** The filter itself is safe: `typed` is not changed, so a just-added player comes back when the squad query returns. But a player who was archived after Save for later is dropped from the XI with no message. The user sees only a smaller count. In a very short time window after adding a player, a tap on another player (`XiStep.tsx:20`) can drop the new one from `typed`.

### [NOTE] components/match-setup/TeamStep.tsx:23 — Accessibility (names)
`<button type="button" className="btn mt" onClick={() => onNew(k)}>New team</button>`
**Problem:** Two buttons have the same name "New team". A screen reader user cannot tell which side each one fills. "New player" is inside a named region, so it is less of a problem.
**Suggestion:** `aria-label={`New team for Team ${i + 1}`}` (the e2e selectors need the same update).

### [NOTE] app/globals.css:64 — Accessibility (contrast, long names)
`.opts.pick button[aria-pressed=true]{border-color:var(--g);background:var(--g)}`
**Problem:** In dark mode the selected fill `#0d4a33` on `#07140e` is hard to tell from an unselected button (about 1.8:1). Also, a long name with no spaces can be cut off in a pick button at 360px. Buttons and inputs meet 44px, and the layout goes to one column.
**Suggestion:** Add a check mark or a gold border for the selected state, and `overflow-wrap:anywhere`.

### [NOTE] app/match/page.tsx:13 — Naming
`const Setup = ({ children }: { children: ReactNode }) => <main className="band">...`
**Problem:** `Setup` was the name of the deleted form. This is only a page wrapper.
**Suggestion:** Rename to `Band`.

## Checked and found correct

- Back, errors, New team, New player and Cancel keep the typed values (`typed` stays in `Wizard`).
- Double tap on Start or Save for later makes one match (`busy`).
- A match started in another tab is not overwritten (`saveSetup` checks `scheduled` in the transaction).
- Teams list not loaded: nothing wrong can be saved from the teams step.
- After Start, the live query shows the scorer for a saved match, and the new URL shows it for a new match.
- Home lists: scheduled, live, completed and abandoned are each in one list.
- D8: the code follows `design.md`. D9: all changed code files are listed in `tasks.md`.
- The new components render names as text only (no raw HTML).

## Verdict Rationale

No finding causes data loss or a security problem, so there is no BLOCK. The first three WARN findings are small fixes in `Wizard.tsx` and should be done before the PR, because a live match cannot be set up again after Start.
