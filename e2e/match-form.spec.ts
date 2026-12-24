import { expect, test } from '@playwright/test';

// The new match form must refuse, with a clear message, every name the save would refuse.
test('names and squads that cannot be saved are refused in the form', async ({ page }) => {
  await page.goto('/match?new=1');
  const start = page.getByRole('button', { name: 'Start match' });
  const team1 = page.getByLabel('Team 1 name');
  const players2 = page.getByLabel('Team 2 players');
  const refused = async (message: string) => {
    await start.click();
    await expect(page.locator('form').getByRole('alert')).toHaveText(message);
    await expect(page).toHaveURL(/\/match\?new=1$/);
  };

  await team1.fill('X');
  await refused('Team names must be 2 to 40 characters.');
  await team1.fill('T'.repeat(41));
  await refused('Team names must be 2 to 40 characters.');
  await team1.fill('T'.repeat(40));

  await players2.fill('Ann Lee\nB');
  await refused('Player names must be 2 to 60 characters. Check "B".');
  await players2.fill(Array.from({ length: 16 }, (_, i) => `Player ${i + 1}`).join('\n'));
  await refused('Each team can have at most 15 players.');

  await players2.fill(Array.from({ length: 15 }, (_, i) => `Player ${i + 1}`).join('\n'));
  await start.click();
  await expect(page).toHaveURL(/\/match\?id=/);
});
