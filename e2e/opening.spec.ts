import { expect, test } from '@playwright/test';
import { newMatch, savedBalls } from './helpers';

test('opening choices can be undone, and the scorer chooses the openers of the 2nd innings', async ({ page }) => {
  await newMatch(page, [['Team 1', ['Ann One', 'Amy Two']], ['Team 2', ['Bea One', 'Bel Two', 'Bri Three']]]);

  // A wrong opening bowler and a wrong second batter are taken back, one at a time.
  const choose = (name: string) => page.locator('.opts').getByRole('button', { name: new RegExp(`^${name}`) }).click();
  const undo = page.getByRole('button', { name: 'Undo last choice' });
  await choose('Ann One');
  await choose('Amy Two');
  await choose('Bea One');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Opening bowler · Team 2' })).toBeVisible();
  await undo.click();
  await expect(page.getByRole('heading', { name: 'Opening batters · Team 1' })).toBeVisible();
  await expect(page.getByText('Who is at the other end?')).toBeVisible();
  // The toss says which team bats first, so the first batter can be taken back too.
  await undo.click();
  await expect(page.getByText('Who faces the first ball?')).toBeVisible();
  await expect(undo).toHaveCount(0);
  await choose('Ann One');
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
