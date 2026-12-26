import { expect, test } from '@playwright/test';
import { savedBalls } from './helpers';

test('opening choices can be undone, and the scorer chooses the openers of the 2nd innings', async ({ page }) => {
  await page.goto('/match?new=1');
  await page.getByLabel('Team 1 players').fill('Ann One\nAmy Two');
  await page.getByLabel('Team 2 players').fill('Bea One\nBel Two\nBri Three');
  await page.getByLabel('Overs per innings').fill('1');
  await page.getByRole('button', { name: 'Start match' }).click();

  // A wrong opening bowler and a wrong second batter are taken back, one at a time.
  const choose = (name: string) => page.locator('.opts').getByRole('button', { name: new RegExp(`^${name}`) }).click();
  const undo = page.getByRole('button', { name: 'Undo last choice' });
  await choose('Bea One');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Opening bowler · Team 2' })).toBeVisible();
  await undo.click();
  await expect(page.getByRole('heading', { name: 'Opening batters · Team 1' })).toBeVisible();
  await expect(page.getByText('Who is at the other end?')).toBeVisible();
  // This match has no toss: the first batter says which team bats first, so that choice stays.
  await expect(undo).toHaveCount(0);
  await choose('Amy Two');
  await choose('Bri Three');

  await page.getByRole('button', { name: 'Wicket' }).click();
  await page.getByRole('button', { name: 'Confirm wicket' }).click();
  await expect(page.getByRole('heading', { name: 'Opening batters · Team 2' })).toBeVisible();
  await expect(page.getByText('Who faces the first ball?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo last ball' })).toBeVisible();
  await choose('Bri Three');
  await choose('Bea One');
  await choose('Ann One');
  await expect(page.locator('td.strike')).toHaveText('Bri Three');
  await expect.poll(() => savedBalls(page)).toBe(1);
  await page.reload();
  await expect(page.locator('td.strike')).toHaveText('Bri Three');

  // Undo before the first ball of the 2nd innings takes back the last ball of the 1st.
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('.board')).toContainText('Team 1 · 1st innings');
});
