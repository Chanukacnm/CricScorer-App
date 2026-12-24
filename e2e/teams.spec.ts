import { expect, test, type Page } from '@playwright/test';

// Each test uses its own browser context, so IndexedDB starts empty.
const uid = () => Math.random().toString(36).slice(2, 7).replace(/[0-9]/g, 'x');

async function newTeam(page: Page, name: string, short?: string) {
  await page.goto('/teams');
  await page.getByRole('button', { name: 'New team' }).click();
  await page.getByLabel('Team name').fill(name);
  if (short) await page.getByLabel(/Short name/).fill(short);
  await page.getByRole('button', { name: 'Create team' }).click();
}

test('create a team and edit its name', async ({ page }) => {
  await newTeam(page, 'Red Lions');
  await expect(page.getByRole('heading', { name: 'Red Lions' })).toBeVisible();
  await expect(page.getByLabel(/Short name/)).toHaveValue('RL');
  await page.getByLabel('Team name').fill('Blue Lions');
  await page.getByRole('button', { name: 'Save team' }).click();
  await expect(page.getByRole('heading', { name: 'Blue Lions' })).toBeVisible();
  await page.goto('/teams');
  await expect(page.getByText('Blue Lions')).toBeVisible();
  await page.getByLabel('Search teams').fill('zzz');
  await expect(page.getByText('No team matches this search.')).toBeVisible();
});

test('duplicate active name and bad short name are refused', async ({ page }) => {
  await newTeam(page, 'Tigers', 'TIG');
  await expect(page.getByRole('heading', { name: 'Tigers' })).toBeVisible();
  await page.goto('/teams');
  await page.getByRole('button', { name: 'New team' }).click();
  await page.getByLabel('Team name').fill('  tigers ');
  await page.getByLabel(/Short name/).fill('TGR');
  await page.getByRole('button', { name: 'Create team' }).click();
  await expect(page.getByText('You already have an active team named "tigers"')).toBeVisible();
  await page.getByLabel('Team name').fill('Bears');
  await page.getByLabel(/Short name/).fill('AB1');
  await page.getByRole('button', { name: 'Create team' }).click();
  const refused = page.getByText('Short name must be 2 to 4 capital letters');
  await expect(refused).toBeVisible();
  // A good short name clears the message, so the next refusals are about the new values.
  for (const bad of ['A', 'ABCDE']) {
    await page.getByLabel(/Short name/).fill('ABCD');
    await page.getByLabel('Team name').fill('Tigers');
    await page.getByRole('button', { name: 'Create team' }).click();
    await expect(refused).toHaveCount(0);
    await page.getByLabel('Team name').fill('Bears');
    await page.getByLabel(/Short name/).fill(bad);
    await page.getByRole('button', { name: 'Create team' }).click();
    await expect(refused).toBeVisible();
  }
  await expect(page).toHaveURL(/\/teams$/);
});

test('archive hides the team from the list', async ({ page }) => {
  await newTeam(page, 'Old Boys', 'OB');
  await page.getByRole('button', { name: 'Archive team' }).click();
  await page.getByRole('button', { name: 'Yes, archive' }).click();
  await expect(page).toHaveURL(/\/teams$/);
  await expect(page.getByText('Old Boys')).toHaveCount(0);
});

test('a player in two squads: removing from one keeps the other (AC-6)', async ({ page }) => {
  const player = `Shared ${uid()} Player`;
  await newTeam(page, 'Alpha XI', 'ALP');
  await page.getByLabel('New player (full name)').fill(player);
  await page.getByRole('button', { name: 'Add new player' }).click();
  await expect(page.getByRole('button', { name: `Remove ${player} from squad` })).toBeVisible();

  await newTeam(page, 'Beta XI', 'BET');
  await page.getByRole('button', { name: 'Add players', exact: true }).click();
  await page.getByLabel('Search players').fill(player);
  await page.getByRole('button', { name: `Add ${player} to squad` }).click();
  await expect(page.getByRole('button', { name: `Remove ${player} from squad` })).toBeVisible();

  await page.getByRole('button', { name: `Remove ${player} from squad` }).click();
  await expect(page.getByRole('button', { name: `Remove ${player} from squad` })).toHaveCount(0);

  await page.goto('/teams');
  await page.getByRole('link', { name: /Alpha XI/ }).click();
  await expect(page.getByRole('button', { name: `Remove ${player} from squad` })).toBeVisible();
});

test('a team name with HTML shows as text and runs nothing (AC-58)', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  const name = '<img src=x onerror=alert(1)>';
  await newTeam(page, name, 'IMG');
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await page.goto('/teams');
  await expect(page.getByText(name)).toBeVisible();
  await expect(page.locator('main img[src="x"]')).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(dialogs).toEqual([]);
});
