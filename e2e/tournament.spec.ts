import { expect, test, type Page } from '@playwright/test';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const alert = (page: Page) => page.locator('form').getByRole('alert');
const team = (page: Page, name: string) => page.locator('form').getByRole('button', { name, exact: true });

/** A new team inside the tournament form. It is chosen at once. */
async function addTeam(page: Page, name: string) {
  await press(page, 'New team');
  await page.getByLabel('Team name').fill(name);
  await press(page, 'Create team');
  await expect(team(page, name)).toHaveAttribute('aria-pressed', 'true');
}
async function openForm(page: Page) {
  await page.goto('/tournaments');
  await press(page, 'New tournament');
}
/** Saves a tournament. The teams are made when `make` is set, else chosen. */
async function newTournament(page: Page, name: string, start: string, teams: string[], make = false) {
  await openForm(page);
  await page.getByLabel('Tournament name').fill(name);
  await page.getByLabel('Start date').fill(start);
  for (const t of teams) await (make ? addTeam(page, t) : team(page, t).click());
  await press(page, 'Create tournament');
  await expect(page).toHaveURL(/\/tournament\?id=/);
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

test('a tournament with new teams is kept after a reload (AC-1, AC-104, AC-58)', async ({ page }) => {
  const name = '<img src=x onerror=alert(1)>';
  await openForm(page);
  await page.getByLabel('Tournament name').fill(name);
  await page.getByLabel('Start date').fill('2027-01-10');
  await page.getByLabel('End date').fill('2027-02-20');
  await page.getByLabel('Ball type').selectOption('leather');
  await page.getByLabel('Overs').fill('12');
  await page.getByLabel('Points for a win').fill('3');
  await page.getByLabel('Points for a tie').fill('2');
  await page.getByLabel('Points for no result').fill('0');
  for (const t of ['Red Lions', 'Blue Bears', 'Green Goats']) await addTeam(page, t);
  await page.getByRole('button', { name: 'Create tournament' }).dblclick();
  await expect(page).toHaveURL(/\/tournament\?id=/);
  await page.reload();
  await expect(page.getByRole('heading', { name })).toHaveText(name);
  await expect(page.locator('main img')).toHaveCount(0);
  await expect(page.getByText('Jan 10, 2027 to Feb 20, 2027 · League · 12 overs · Leather ball')).toBeVisible();
  await expect(page.getByText('Points: win 3, tie 2, no result 0')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Teams (3)' }).getByRole('listitem')).toHaveText(['Blue Bears', 'Green Goats', 'Red Lions']);
  await page.goto('/tournaments');
  await expect(page.getByRole('link', { name: /12 overs · 3 teams/ })).toHaveCount(1);
});

test('wrong values are refused with a message and the typed values stay (AC-102)', async ({ page }) => {
  await openForm(page);
  const field = (label: string) => page.getByLabel(label);
  const refused = async (message: string) => {
    await press(page, 'Create tournament');
    await expect(alert(page)).toHaveText(message);
  };
  await refused('Choose 2 to 32 teams. Now 0 chosen.');
  await addTeam(page, 'Red Lions');
  await refused('Choose 2 to 32 teams. Now 1 chosen.');
  await addTeam(page, 'Blue Bears');
  await refused('The name must be 2 to 60 characters.');
  await field('Tournament name').fill('x'.repeat(61));
  await refused('The name must be 2 to 60 characters.');
  await field('Tournament name').fill('Club Cup');
  await refused('Choose the start date.');
  await field('Start date').fill('2027-01-10');
  await field('End date').fill('2027-01-09');
  await refused('The end date cannot be before the start date.');
  await field('End date').fill('2027-01-10');
  // Only the month is cleared: the browser then gives an empty value.
  await field('End date').press('Backspace');
  await refused('The end date is not complete. Complete it or clear it.');
  await field('End date').fill('2027-01-10');
  for (const wrong of ['0', '51', '', '2.5']) {
    await field('Overs').fill(wrong);
    await refused('Overs must be a whole number from 1 to 50.');
  }
  await field('Overs').fill('8');
  for (const wrong of ['', '11', '-1', 'x']) {
    await field('Points for a tie').fill(wrong);
    await refused('Points for a tie must be a whole number from 0 to 10.');
  }
  await field('Points for a tie').fill('0');
  await expect(field('Tournament name')).toHaveValue('Club Cup');
  await expect(field('Overs')).toHaveValue('8');
  await expect(page.getByRole('heading', { name: 'Teams · 2 chosen' })).toBeVisible();
  await press(page, 'Create tournament');
  await expect(page.getByText('Points: win 2, tie 0, no result 1')).toBeVisible();
});

test('edit changes details and teams, cancel changes nothing (AC-103)', async ({ page }) => {
  await openForm(page);
  await page.getByLabel('Tournament name').fill('Club Cup');
  await page.getByLabel('Start date').fill('2027-01-10');
  await page.getByLabel('End date').fill('2027-01-20');
  await page.getByLabel('Ball type').selectOption('leather');
  for (const [label, points] of [['a win', '5'], ['a tie', '3'], ['no result', '2']]) await page.getByLabel(`Points for ${label}`).fill(points);
  for (const t of ['Red Lions', 'Blue Bears']) await addTeam(page, t);
  await press(page, 'Create tournament');
  await press(page, 'Edit tournament');
  await page.getByLabel('Tournament name').fill('Not Saved');
  await team(page, 'Red Lions').click();
  await press(page, 'Cancel');
  await expect(page.getByRole('heading', { name: 'Club Cup' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Red Lions' })).toBeVisible();

  await press(page, 'Edit tournament');
  await expect(page.getByLabel('Tournament name')).toHaveValue('Club Cup');
  await page.getByLabel('Tournament name').fill('Winter Cup');
  await page.getByLabel('Overs').fill('6');
  await team(page, 'Red Lions').click();
  await addTeam(page, 'Green Goats');
  await press(page, 'Save tournament');
  await expect(page.getByRole('heading', { name: 'Winter Cup' })).toBeVisible();
  await page.reload();
  // What was not changed is still as it was.
  await expect(page.getByText('Jan 10, 2027 to Jan 20, 2027 · League · 6 overs · Leather ball')).toBeVisible();
  await expect(page.getByText('Points: win 5, tie 3, no result 2')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Teams (2)' }).getByRole('listitem')).toHaveText(['Blue Bears', 'Green Goats']);
});

test('a chosen team that is archived in another tab does not block the form (AC-102)', async ({ page, context }) => {
  await openForm(page);
  await page.getByLabel('Tournament name').fill('Club Cup');
  await page.getByLabel('Start date').fill('2027-01-10');
  for (const t of ['Red Lions', 'Blue Bears', 'Green Goats']) await addTeam(page, t);
  await expect(page.getByRole('heading', { name: 'Teams · 3 chosen' })).toBeFocused();
  const other = await context.newPage();
  await other.goto('/teams');
  await other.getByRole('link', { name: /Green Goats/ }).click();
  await press(other, 'Archive team');
  await press(other, 'Yes, archive');
  await expect(other).toHaveURL(/\/teams$/);
  await expect(page.getByRole('heading', { name: 'Teams · 2 chosen' })).toBeVisible();
  await press(page, 'Create tournament');
  await expect(page.getByRole('heading', { name: 'Teams (2)' })).toBeVisible();
});

test('the list has the newest first, and an archived tournament is gone (AC-105)', async ({ page }) => {
  await page.goto('/tournaments');
  await expect(page.getByText('No tournaments yet. Create your first tournament.')).toBeVisible();
  await newTournament(page, 'Middle Cup', '2027-02-01', ['Red Lions', 'Blue Bears'], true);
  await newTournament(page, 'Old Cup', '2026-02-01', ['Red Lions', 'Blue Bears']);
  await newTournament(page, 'New Cup', '2028-02-01', ['Red Lions', 'Blue Bears']);
  const url = page.url();
  await page.goto('/tournaments');
  const cards = page.locator('main').getByRole('listitem');
  await expect(cards).toHaveText([/New Cup.*2028 · 20 overs · 2 teams/, /Middle Cup.*2027/, /Old Cup.*2026/]);
  await cards.first().getByRole('link').click();
  await press(page, 'Archive tournament');
  await press(page, 'Yes, archive');
  await expect(page).toHaveURL(/\/tournaments$/);
  await expect(cards).toHaveText([/Middle Cup/, /Old Cup/]);
  for (const address of [url, '/tournament', '/tournament?id=x']) {
    await page.goto(address);
    await expect(page.getByText('This tournament was not found.')).toBeVisible();
  }
});
