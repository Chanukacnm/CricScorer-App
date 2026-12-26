import { expect, test, type Page } from '@playwright/test';

const NAMES = Array.from({ length: 11 }, (_, i) => `Player ${'ABCDEFGHIJK'[i]}`);
const box = (page: Page) => page.getByLabel(/^New players/);

async function newTeam(page: Page, name: string) {
  await page.goto('/teams');
  await page.getByRole('button', { name: 'New team' }).click();
  await page.getByLabel('Team name').fill(name);
  await page.getByRole('button', { name: 'Create team' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

test('11 pasted names make a squad with one tap, and stay after a reload (AC-99)', async ({ page }) => {
  await newTeam(page, 'Red Lions');
  await box(page).fill(NAMES.map((n, i) => `${i + 1}. ${n}`).join('\n'));
  await page.getByRole('button', { name: 'Add 11 players' }).dblclick();
  await expect(page.getByRole('heading', { name: 'Squad (11)' })).toBeVisible();
  await expect(page.getByText('11 players added.')).toBeVisible();
  await expect(box(page)).toHaveValue('');
  // A slower double tap: its second tap comes after the save. It changes nothing.
  await page.getByRole('button', { name: 'Add new players' }).dispatchEvent('click', { detail: 2 });
  await page.getByRole('button', { name: 'Remove Player A from squad' }).dispatchEvent('click', { detail: 2 });
  await expect(page.getByText('11 players added.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Squad (11)' })).toBeVisible();
  for (const n of NAMES) await expect(page.getByRole('button', { name: `Remove ${n} from squad` })).toBeVisible();
});

test('a refused list says which name and keeps the text; a name with HTML is only text (AC-101, AC-58)', async ({ page }) => {
  await newTeam(page, 'Tigers');
  const html = '<img src=x onerror=alert(1)>';
  await box(page).fill(`${html}\nKamal\nkamal`);
  await page.getByRole('button', { name: 'Add 3 players' }).click();
  await expect(page.getByText('"kamal" is more than once in the list.')).toBeVisible();
  await expect(box(page)).toHaveValue(`${html}\nKamal\nkamal`);
  await expect(page.getByText('No players in this squad yet.')).toBeVisible();
  await box(page).fill(html);
  await page.getByRole('button', { name: 'Add 1 player' }).click();
  await expect(page.getByRole('button', { name: `Remove ${html} from squad` })).toBeVisible();
  await expect(page.locator('main img[src="x"]')).toHaveCount(0);
});

test('names added in the match setup are chosen, and nothing typed before is lost (AC-100)', async ({ page }) => {
  await newTeam(page, 'Alpha');
  await box(page).fill('Old Hand');
  await page.getByRole('button', { name: 'Add 1 player' }).click();
  await expect(page.getByRole('heading', { name: 'Squad (1)' })).toBeVisible();
  await newTeam(page, 'Beta');
  await box(page).fill('Bea One');
  await page.getByRole('button', { name: 'Add 1 player' }).click();
  await expect(page.getByRole('heading', { name: 'Squad (1)' })).toBeVisible();
  await page.goto('/match?new=1');
  await page.getByLabel('Team 1', { exact: true }).selectOption({ label: 'Alpha' });
  await page.getByLabel('Team 2', { exact: true }).selectOption({ label: 'Beta' });
  await page.getByLabel('Overs per innings').fill('7');
  await page.getByRole('button', { name: 'Next: playing XI' }).click();
  const alpha = page.getByRole('region', { name: 'Alpha', exact: true });
  await alpha.getByRole('button', { name: 'Old Hand' }).click();
  await alpha.getByLabel('Captain').selectOption({ label: 'Old Hand' });
  const beta = page.getByRole('region', { name: 'Beta', exact: true });
  await beta.getByRole('button', { name: 'Bea One' }).click();

  await alpha.getByRole('button', { name: 'Add many names' }).click();
  await expect(box(page)).toBeFocused();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(alpha.getByRole('heading')).toHaveText('Alpha · 1 chosen');

  await alpha.getByRole('button', { name: 'Add many names' }).click();
  await box(page).fill(NAMES.join('\n'));
  await page.getByRole('button', { name: 'Add 11 players' }).click();
  await expect(alpha.getByRole('heading')).toHaveText('Alpha · 12 chosen');
  for (const n of ['Old Hand', ...NAMES]) await expect(alpha.getByRole('button', { name: n })).toHaveAttribute('aria-pressed', 'true');
  await expect(alpha.getByLabel('Captain').locator('option:checked')).toHaveText('Old Hand');
  await expect(beta.getByRole('button', { name: 'Bea One' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Team 1', { exact: true }).locator('option:checked')).toHaveText('Alpha');
  await expect(page.getByLabel('Team 2', { exact: true }).locator('option:checked')).toHaveText('Beta');
  await expect(page.getByLabel('Overs per innings')).toHaveValue('7');
  await page.goto('/players');
  await expect(page.getByText('Player K')).toBeVisible();
});
