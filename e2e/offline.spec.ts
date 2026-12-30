import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, test, type Page } from '@playwright/test';
import { installOffline, newMatch, readyToScore, savedBalls, scoreMatch, startFixture } from './helpers';

// AC-40 / NFR-1: after one online visit every page opens, and a full match can be created,
// scored and viewed with the network off. AC-57: the worker's cache rules.

const PAGES: [string, (p: Page) => ReturnType<Page['getByRole']>][] = [
  ['/', (p) => p.getByRole('link', { name: 'Home' })],
  ['/matches', (p) => p.getByRole('heading', { name: 'Matches' })],
  ['/tournaments', (p) => p.getByRole('heading', { name: 'Tournaments' })],
  ['/teams', (p) => p.getByRole('heading', { name: 'Teams' })],
  ['/players', (p) => p.getByRole('heading', { name: 'Players' })],
  ['/match?new=1', (p) => p.getByRole('button', { name: 'Next: playing XI' })],
];

/** Owls make 6 in their one over; Otters pass it in two balls. */
async function playOfflineMatch(page: Page, known = false) {
  await newMatch(page, [['Offline Owls', ['Olive Owl', 'Oscar Owl']], ['Offline Otters', ['Ollie Otter', 'Ona Otter']]], { known });
  await readyToScore(page);
  for (let i = 1; i <= 6; i++) {
    await page.getByRole('button', { name: '1 runs' }).click();
    await expect.poll(() => savedBalls(page)).toBe(i);
  }
  await readyToScore(page);
  await page.getByRole('button', { name: '6 runs' }).click();
  await page.getByRole('button', { name: '1 runs' }).click();
  await expect(page.locator('.board')).toContainText('Offline Otters won by');
  await expect.poll(() => savedBalls(page)).toBe(8);
}

test('with the network off every page opens and a match is created, scored and kept (AC-40)', async ({ page, context }) => {
  test.setTimeout(120_000);
  await installOffline(page);
  // A saved match made while online.
  await page.getByRole('button', { name: 'Load sample match' }).click();
  await expect(page).toHaveURL(/\/match\?id=/);
  const savedUrl = page.url();
  await expect(page.locator('.score')).toBeVisible();

  await context.setOffline(true);
  // Proof the network is really off, also for the worker: an uncached file cannot load.
  expect(await page.evaluate(() => fetch('/_next/static/not-cached-probe.js').then(() => 'loaded', () => 'failed'))).toBe('failed');
  await page.goto('/');
  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: 'Offline' })).toBeVisible();
  await expect(page.getByText('Live matches')).toBeVisible();
  for (const [path, landmark] of PAGES) {
    await page.goto(path);
    await expect(landmark(page)).toBeVisible();
  }
  await page.goto(savedUrl);
  await expect(page.locator('.score')).toBeVisible();

  // A team and a player, made offline, and their own pages.
  await page.goto('/teams');
  await page.getByRole('button', { name: 'New team' }).click();
  await page.getByLabel('Team name').fill('Hill Hawks');
  await page.getByRole('button', { name: 'Create team' }).click();
  await expect(page).toHaveURL(/\/team\?id=/);
  await page.getByLabel(/^New players/).fill('Harry Hawk');
  await page.getByRole('button', { name: 'Add 1 player' }).click();
  await expect(page.getByRole('button', { name: 'Remove Harry Hawk from squad' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Hill Hawks' })).toBeVisible();
  // A tournament, made offline, and its own page.
  await page.goto('/tournaments');
  await page.getByRole('button', { name: 'New tournament' }).click();
  await page.getByLabel('Tournament name').fill('Rain Cup');
  await page.getByLabel('Start date').fill('2027-01-10');
  await page.getByRole('button', { name: 'Hill Hawks' }).click();
  await page.getByRole('button', { name: 'New team' }).click();
  await page.getByLabel('Team name').fill('Valley Voles');
  await page.getByRole('button', { name: 'Create team' }).click();
  await page.getByRole('button', { name: 'Create tournament' }).click();
  await expect(page).toHaveURL(/\/tournament\?id=/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Rain Cup' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Teams (2)' })).toBeVisible();
  await page.getByRole('button', { name: 'Teams play once' }).click();
  await page.getByRole('link', { name: 'Hill Hawks v Valley Voles' }).click();
  await expect(page.getByRole('heading', { name: 'Teams and details' })).toBeVisible();
  // A knockout draw and its bracket.
  await page.goto('/tournaments');
  await page.getByRole('button', { name: 'New tournament' }).click();
  await page.getByLabel('Tournament name').fill('Sun Cup');
  await page.getByLabel('Start date').fill('2027-01-10');
  await page.getByLabel('Format').selectOption({ label: 'Knockout' });
  for (const t of ['Hill Hawks', 'Valley Voles']) await page.getByRole('button', { name: t }).click();
  await page.getByRole('button', { name: 'New team' }).click();
  await page.getByLabel('Team name').fill('Lake Larks');
  await page.getByRole('button', { name: 'Create team' }).click();
  await page.getByRole('button', { name: 'Create tournament' }).click();
  await page.getByRole('button', { name: 'Make the draw' }).click();
  await expect(page.getByRole('group', { name: 'Final', exact: true })).toBeVisible(); // saved: a reload before this would stop the save
  // Two teams change places: the one with the bye and one of the first match.
  const bye = page.locator('.place > b'), rested = await bye.innerText(), other = rested === 'Hill Hawks' ? 'Lake Larks' : 'Hill Hawks';
  await page.getByRole('button', { name: 'Swap two teams' }).click();
  await page.getByLabel('First team').selectOption({ label: rested });
  await page.getByLabel('Second team').selectOption({ label: other });
  await page.getByRole('button', { name: 'Swap teams', exact: true }).click();
  await expect(bye).toHaveText(other);
  await page.reload();
  await expect(page.getByRole('group', { name: 'Final', exact: true })).toContainText(other);
  // Groups, their fixtures, and the knockout from the tables.
  await page.goto('/tournaments');
  await page.getByRole('button', { name: 'New tournament' }).click();
  await page.getByLabel('Tournament name').fill('Moon Cup');
  await page.getByLabel('Start date').fill('2027-01-10');
  await page.getByLabel('Format').selectOption({ label: 'Groups and knockout' });
  await page.getByLabel('Teams of each group that go through').fill('2');
  await page.getByLabel('Overs per innings').fill('1');
  for (const t of ['Hill Hawks', 'Valley Voles', 'Lake Larks']) await page.getByRole('button', { name: t }).click();
  await page.getByRole('button', { name: 'New team' }).click();
  await page.getByLabel('Team name').fill('Moor Mice');
  await page.getByRole('button', { name: 'Create team' }).click();
  await page.getByRole('button', { name: 'Create tournament' }).click();
  for (const [t, g] of [['Hill Hawks', 'A'], ['Valley Voles', 'A'], ['Lake Larks', 'B'], ['Moor Mice', 'B']]) {
    await page.getByLabel(t).selectOption({ label: `Group ${g}` });
    await expect(page.getByLabel(t).locator('option:checked')).toHaveText(`Group ${g}`);
  }
  await page.getByRole('button', { name: 'Teams play once' }).click();
  const group = page.getByRole('group', { name: 'Group A, round 1' });
  const pair = (await group.locator('b').innerText()).split(' v ') as [string, string];
  await group.getByRole('link').click();
  await startFixture(page, pair);
  await readyToScore(page);
  await scoreMatch(page);
  await page.getByRole('link', { name: '← Tournament' }).click();
  await page.getByRole('button', { name: 'Make the knockout' }).click();
  await expect(page.getByRole('heading', { name: 'Knockout (2)' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Knockout (2)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fixtures (2)' })).toBeVisible();
  await page.goto('/players');
  await page.getByRole('link', { name: /Harry Hawk/ }).click();
  await expect(page).toHaveURL(/\/player\?id=/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Harry Hawk' })).toBeVisible();

  // A full one-over match, made, scored to the result and viewed offline.
  await playOfflineMatch(page);
  await page.reload();
  await expect(page.locator('.board')).toContainText('Offline Otters won by 1 wicket');
  await page.getByRole('tab', { name: 'Scorecard' }).click();
  await expect(page.locator('.inn').nth(0).locator('.tot')).toContainText('6/0 · 1.0 ov');
  await expect(page.locator('.inn').nth(1).locator('.tot')).toContainText('7/0 · 0.2 ov');
  await page.getByRole('tab', { name: 'Overs' }).click();
  await expect(page.locator('.inn')).toHaveCount(2);
  await expect(page.getByRole('status').filter({ hasText: 'Offline' })).toBeVisible();

  // Back online: the network is used again.
  await context.setOffline(false);
  await expect(page.getByRole('status').filter({ hasText: /^Online/ })).toBeVisible();
  await page.goto('/teams');
  await expect(page.getByRole('heading', { name: 'Teams' })).toBeVisible();
});

test('pages still open offline after the browser is closed and opened again (AC-40)', async ({ baseURL }) => {
  // Starts and closes two full Chrome browsers. Closing one took 84 s on a loaded computer (1 s when idle).
  test.setTimeout(300_000);
  const dir = mkdtempSync(join(tmpdir(), 'cricscorer-offline-'));
  const opts = { channel: 'chrome', baseURL, viewport: test.info().project.use.viewport ?? undefined };
  try {
    const first = await chromium.launchPersistentContext(dir, opts);
    const online = first.pages()[0] ?? (await first.newPage());
    await installOffline(online);
    await playOfflineMatch(online);
    await first.close();

    const again = await chromium.launchPersistentContext(dir, { ...opts, offline: true });
    try {
      const page = again.pages()[0] ?? (await again.newPage());
      for (const [path, landmark] of PAGES) {
        await page.goto(path);
        await expect(landmark(page)).toBeVisible();
      }
      await expect(page.getByRole('status').filter({ hasText: 'Offline' })).toBeVisible();
      // The saved data is still there too.
      await page.goto('/');
      await page.getByRole('link', { name: /Offline Owls v Offline Otters/ }).click();
      await expect(page.locator('.board')).toContainText('Offline Otters won by');
      await expect.poll(() => savedBalls(page)).toBe(8);

      // The pages of one team and one player open too.
      await page.goto('/teams');
      await page.getByRole('link', { name: /Offline Owls/ }).click();
      await expect(page).toHaveURL(/\/team\?id=/);
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Offline Owls' })).toBeVisible();
      await page.goto('/players');
      await page.getByRole('link', { name: /Olive Owl/ }).click();
      await expect(page).toHaveURL(/\/player\?id=/);
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Olive Owl' })).toBeVisible();

      // A second full match is created, scored and viewed, still offline.
      await playOfflineMatch(page, true);
      await page.reload();
      await expect(page.locator('.board')).toContainText('Offline Otters won by 1 wicket');
      await page.getByRole('tab', { name: 'Scorecard' }).click();
      await expect(page.locator('.inn').nth(0).locator('.tot')).toContainText('6/0 · 1.0 ov');
      await expect(page.locator('.inn').nth(1).locator('.tot')).toContainText('7/0 · 0.2 ov');
      await expect(page.getByRole('status').filter({ hasText: 'Offline' })).toBeVisible();
    } finally {
      await again.close();
    }
  } finally {
    // Windows can hold a Chrome file for a moment after Chrome has closed.
    rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 500 });
  }
});
