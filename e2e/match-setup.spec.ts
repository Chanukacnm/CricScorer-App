import { expect, test, type Page } from '@playwright/test';
import { newMatch, newPlayer, readyToScore } from './helpers';

const alert = (page: Page) => page.locator('form').getByRole('alert');
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
async function newTeam(page: Page, side: 0 | 1, name: string) {
  await page.getByRole('button', { name: 'New team' }).nth(side).click();
  await page.getByLabel('Team name').fill(name);
  await press(page, 'Create team');
  await expect(page.getByLabel(`Team ${side + 1}`, { exact: true }).locator('option:checked')).toHaveText(name);
}
const squad = (page: Page, team: string) => page.getByRole('region', { name: team, exact: true });

test('wrong choices are refused with a message, and Back or an error keeps what was typed (AC-9, AC-73)', async ({ page }) => {
  await page.goto('/match?new=1');
  const next = 'Next: playing XI', overs = page.getByLabel('Overs per innings');
  await page.getByLabel(/^Ground/).fill('Main Park');
  await press(page, next);
  await expect(alert(page)).toHaveText('Choose both teams.');
  await newTeam(page, 0, 'Red Lions');
  await page.getByLabel('Team 2', { exact: true }).selectOption({ label: 'Red Lions' });
  await press(page, next);
  await expect(alert(page)).toHaveText('Choose two different teams.');
  await newTeam(page, 1, 'Blue Bears');
  for (const wrong of ['0', '51', '']) {
    await overs.fill(wrong);
    await press(page, next);
    await expect(alert(page)).toHaveText('Overs must be a whole number from 1 to 50.');
  }
  await overs.fill('7');
  await press(page, next);

  await expect(squad(page, 'Red Lions').getByText('fewer than 2 players')).toBeVisible();
  await newPlayer(page, 'Red Lions', 'Rita One');
  await press(page, 'Next: toss');
  await expect(alert(page)).toHaveText('Choose at least 2 players for Red Lions.');
  await newPlayer(page, 'Red Lions', 'Rosa Two');
  for (const p of ['Bea One', 'Bel Two']) await newPlayer(page, 'Blue Bears', p);
  await press(page, 'Next: toss');
  await expect(alert(page)).toHaveText('Choose the captain of Red Lions.');
  await squad(page, 'Red Lions').getByLabel('Captain').selectOption('Rosa Two');
  await press(page, 'Next: toss');
  await expect(alert(page)).toHaveText('Choose the wicket-keeper of Red Lions.');
  await squad(page, 'Red Lions').getByLabel('Wicket-keeper').selectOption('Rita One');
  for (const f of ['Captain', 'Wicket-keeper']) await squad(page, 'Blue Bears').getByLabel(f).selectOption('Bea One');

  await press(page, 'Back');
  await expect(overs).toHaveValue('7');
  await expect(page.getByLabel(/^Ground/)).toHaveValue('Main Park');
  await press(page, next);
  await expect(squad(page, 'Red Lions').getByLabel('Captain').locator('option:checked')).toHaveText('Rosa Two');
  await expect(page.getByRole('button', { name: 'Bel Two' })).toHaveAttribute('aria-pressed', 'true');
  await press(page, 'Next: toss');
  await press(page, 'Start match');
  await expect(alert(page)).toHaveText('Choose who won the toss and what they chose.');
  await press(page, 'Blue Bears');
  await press(page, 'Bat');
  await press(page, 'Start match');
  await expect(page.locator('.board')).toContainText('Blue Bears · 1st innings');
});

test('the toss winner bowls, so the other team bats; the scorecard shows the toss as text (AC-10, SR-16)', async ({ page }) => {
  const html = '<img src=x onerror=alert(1)>';
  page.on('dialog', () => { throw new Error('a name ran as code'); });
  await newMatch(page, [[html, ['Ann One', 'Amy Two']], ['Blue Bears', ['Bea One', 'Bel Two']]], { decision: 'Bowl' });
  await expect(page.locator('.board')).toContainText('Blue Bears · 1st innings');
  await expect(page.getByRole('heading', { name: 'Opening batters · Blue Bears' })).toBeVisible();
  await readyToScore(page);
  await page.getByRole('tab', { name: 'Scorecard' }).click();
  await expect(page.getByText(`${html} won the toss and chose to bowl`)).toBeVisible();
  await expect(page.locator('img[src=x]')).toHaveCount(0);
});

test('a match saved for later continues at the playing XI (AC-70); new teams and players are on their pages (AC-71)', async ({ page }) => {
  await page.goto('/match?new=1');
  await press(page, 'Save for later');
  await expect(alert(page)).toHaveText('Choose both teams.');
  await newTeam(page, 0, 'Red Lions');
  await newTeam(page, 1, 'Blue Bears');
  await page.getByLabel('Overs per innings').fill('12');
  await page.getByLabel('Ball', { exact: true }).selectOption('Leather ball');
  await page.getByLabel(/^Ground/).fill('Main Park');
  await page.getByLabel(/^Date and time/).fill('2027-01-15T09:30');
  // A fast double tap saves one match.
  await page.getByRole('button', { name: 'Save for later' }).dblclick();

  await expect(page.getByRole('heading', { name: 'Upcoming matches' })).toBeVisible();
  const saved = page.getByRole('link', { name: /Red Lions v Blue Bears.*Not started/ });
  await expect(saved).toHaveCount(1);
  await saved.click();
  await expect(page.getByRole('heading', { name: 'Playing XI' })).toBeVisible();
  await page.reload();
  await newPlayer(page, 'Red Lions', 'Rita One');
  await press(page, 'Back');
  await expect(page.getByLabel('Team 1', { exact: true }).locator('option:checked')).toHaveText('Red Lions');
  await expect(page.getByLabel('Team 2', { exact: true }).locator('option:checked')).toHaveText('Blue Bears');
  await expect(page.getByLabel('Overs per innings')).toHaveValue('12');
  await expect(page.getByLabel('Ball', { exact: true })).toHaveValue('leather');
  await expect(page.getByLabel(/^Ground/)).toHaveValue('Main Park');
  await expect(page.getByLabel(/^Date and time/)).toHaveValue('2027-01-15T09:30');
  await press(page, 'Next: playing XI');

  await newPlayer(page, 'Red Lions', 'Rosa Two');
  for (const p of ['Bea One', 'Bel Two']) await newPlayer(page, 'Blue Bears', p);
  for (const [t, p] of [['Red Lions', 'Rita One'], ['Blue Bears', 'Bea One']])
    for (const f of ['Captain', 'Wicket-keeper']) await squad(page, t).getByLabel(f).selectOption(p);
  await press(page, 'Next: toss');
  await press(page, 'Red Lions');
  await press(page, 'Bat');
  await press(page, 'Start match');
  await expect(page.locator('.board')).toContainText('Red Lions · 1st innings');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Live matches' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Upcoming matches' })).toHaveCount(0);

  await page.goto('/teams');
  for (const t of ['Red Lions', 'Blue Bears']) await expect(page.getByText(t, { exact: true })).toBeVisible();
  await page.goto('/players');
  for (const p of ['Rita One', 'Rosa Two', 'Bea One', 'Bel Two']) await expect(page.getByText(p, { exact: true })).toBeVisible();
});

test('a player can be on one side only, and archived teams and players are not offered (AC-72)', async ({ page }) => {
  await newMatch(page, [['Red Lions', ['Rita One', 'Rosa Two']], ['Blue Bears', ['Bea One', 'Bel Two']]]);
  // Rita is in both squads, Bel is archived, and so is a third team.
  await page.goto('/teams');
  await page.getByRole('link', { name: /Blue Bears/ }).click();
  await page.getByRole('button', { name: 'Add players' }).click();
  await page.getByRole('button', { name: 'Add Rita One to squad' }).click();
  await expect(page.getByRole('button', { name: 'Remove Rita One from squad' })).toBeVisible();
  await page.goto('/players');
  await page.getByRole('link', { name: /Bel Two/ }).click();
  await page.getByRole('button', { name: 'Archive player' }).click();
  await page.getByRole('button', { name: 'Yes, archive' }).click();
  await expect(page).toHaveURL(/\/players$/);
  await page.goto('/teams');
  await page.getByRole('button', { name: 'New team' }).click();
  await page.getByLabel('Team name').fill('Old Boys');
  await press(page, 'Create team');
  await page.getByRole('button', { name: 'Archive team' }).click();
  await page.getByRole('button', { name: 'Yes, archive' }).click();
  await expect(page).toHaveURL(/\/teams$/);

  await page.goto('/match?new=1');
  const one = page.getByLabel('Team 1', { exact: true });
  await one.selectOption('Red Lions');
  await expect(one.locator('option')).toHaveText(['Choose a team', 'Blue Bears', 'Red Lions']);
  await page.getByLabel('Team 2', { exact: true }).selectOption('Blue Bears');
  await press(page, 'Next: playing XI');
  await expect(squad(page, 'Blue Bears').getByRole('button', { name: 'Bea One' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bel Two' })).toHaveCount(0);
  const [red, blue] = ['Red Lions', 'Blue Bears'].map((t) => squad(page, t).getByRole('button', { name: /^Rita One/ }));
  await red.click();
  await expect(blue).toBeDisabled();
  await expect(blue).toContainText('in the other team');
  await red.click();
  await blue.click();
  await expect(red).toBeDisabled();
});

test('a saved match is checked again at Start, and the toss belongs to its teams (AC-9, AC-72)', async ({ page }) => {
  test.setTimeout(60_000); // About 90 steps: 12 s on an idle computer, more than 30 s on a loaded one.
  await newMatch(page, [['Red Lions', ['Rita One', 'Rosa Two']], ['Blue Bears', ['Bea One', 'Bel Two']]]);
  await page.goto('/match?new=1');
  await page.getByLabel('Team 1', { exact: true }).selectOption('Red Lions');
  await page.getByLabel('Team 2', { exact: true }).selectOption('Blue Bears');
  await press(page, 'Next: playing XI');
  await expect(page.getByRole('heading', { name: 'Playing XI' })).toBeFocused();
  for (const [t, a, b] of [['Red Lions', 'Rita One', 'Rosa Two'], ['Blue Bears', 'Bea One', 'Bel Two']]) {
    for (const p of [a, b]) await press(page, p);
    for (const f of ['Captain', 'Wicket-keeper']) await squad(page, t).getByLabel(f).selectOption(a);
  }
  await press(page, 'Next: toss');
  await press(page, 'Red Lions');
  await press(page, 'Bat');
  await press(page, 'Back');

  // The second tap of a double tap on Next can land on Start: it does not start the match.
  await press(page, 'Next: toss');
  await expect(page.getByRole('heading', { name: 'Toss' })).toBeFocused();
  await page.getByRole('button', { name: 'Start match' }).dispatchEvent('click', { detail: 2 });
  await expect(page.getByRole('heading', { name: 'Toss' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Red Lions', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await press(page, 'Save for later');
  const saved = page.getByRole('link', { name: /Red Lions v Blue Bears.*Not started/ });
  await expect(saved).toBeVisible();
  await expect(page.locator('.mcard')).toHaveCount(2);

  await page.goto('/teams');
  await page.getByRole('link', { name: /Blue Bears/ }).click();
  await page.getByRole('button', { name: 'Archive team' }).click();
  await page.getByRole('button', { name: 'Yes, archive' }).click();
  await expect(page).toHaveURL(/\/teams$/);
  await page.goto('/');
  await saved.click();
  await press(page, 'Next: toss');
  await press(page, 'Start match');
  await expect(alert(page)).toHaveText('Choose both teams.');
  await expect(page.getByRole('heading', { name: 'Teams and details' })).toBeVisible();

  await newTeam(page, 1, 'Green Goats');
  await expect(alert(page)).toHaveText('');
  await press(page, 'Next: playing XI');
  for (const p of ['Gina One', 'Gail Two']) await newPlayer(page, 'Green Goats', p);
  for (const f of ['Captain', 'Wicket-keeper']) await squad(page, 'Green Goats').getByLabel(f).selectOption('Gina One');
  await press(page, 'Next: toss');
  await press(page, 'Start match');
  await expect(alert(page)).toHaveText('Choose who won the toss and what they chose.');
});

test('upcoming matches show the nearest date first and matches without a date last (AC-70)', async ({ page }) => {
  await page.goto('/match?new=1');
  await newTeam(page, 0, 'Red Lions');
  await newTeam(page, 1, 'Blue Bears');
  for (const [overs, date] of [['11', ''], ['12', '2027-03-01T10:00'], ['13', '2027-01-15T10:00']]) {
    await page.goto('/match?new=1');
    await page.getByLabel('Team 1', { exact: true }).selectOption('Red Lions');
    await page.getByLabel('Team 2', { exact: true }).selectOption('Blue Bears');
    await page.getByLabel('Overs per innings').fill(overs);
    await page.getByLabel(/^Date and time/).fill(date);
    await press(page, 'Save for later');
    await expect(page.getByText(`${overs} overs a side`)).toBeVisible();
  }
  await expect(page.locator('.mcard .note')).toHaveText([/^13 overs/, /^12 overs/, /^11 overs/]);
});
