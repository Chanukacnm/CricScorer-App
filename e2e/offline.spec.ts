import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, test, type Page } from '@playwright/test';
import { readyToScore, savedBalls } from './helpers';

// AC-40 / NFR-1: after one online visit every page opens, and a full match can be created,
// scored and viewed with the network off. AC-57: the worker's cache rules.

const PAGES: [string, (p: Page) => ReturnType<Page['getByRole']>][] = [
  ['/', (p) => p.getByRole('link', { name: 'Home' })],
  ['/matches', (p) => p.getByRole('heading', { name: 'Matches' })],
  ['/tournaments', (p) => p.getByRole('heading', { name: 'Tournaments' })],
  ['/teams', (p) => p.getByRole('heading', { name: 'Teams' })],
  ['/players', (p) => p.getByRole('heading', { name: 'Players' })],
  ['/match?new=1', (p) => p.getByRole('button', { name: 'Start match' })],
];

/** First visit: wait until the worker controls the page and has saved every page and file. */
async function installOffline(page: Page) {
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker?.controller !== null);
  await expect(page.getByRole('status').filter({ hasText: 'Online · works offline' })).toBeVisible();
}

/** Owls make 6 in their one over; Otters pass it in two balls. */
async function playOfflineMatch(page: Page) {
  await page.goto('/match?new=1');
  await page.getByLabel('Team 1 name').fill('Offline Owls');
  await page.getByLabel('Team 2 name').fill('Offline Otters');
  await page.getByLabel('Team 1 players').fill('Olive Owl\nOscar Owl');
  await page.getByLabel('Team 2 players').fill('Ollie Otter\nOna Otter');
  await page.getByLabel('Overs per innings').fill('1');
  await page.getByRole('button', { name: 'Start match' }).click();
  await expect(page).toHaveURL(/\/match\?id=/);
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
  test.setTimeout(60_000);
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
  await page.getByLabel('Team name').fill('Offline Owls');
  await page.getByRole('button', { name: 'Create team' }).click();
  await expect(page).toHaveURL(/\/team\?id=/);
  await page.getByLabel('New player (full name)').fill('Olive Owl');
  await page.getByRole('button', { name: 'Add new player' }).click();
  await expect(page.getByRole('button', { name: 'Remove Olive Owl from squad' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Offline Owls' })).toBeVisible();
  await page.goto('/players');
  await page.getByRole('link', { name: /Olive Owl/ }).click();
  await expect(page).toHaveURL(/\/player\?id=/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Olive Owl' })).toBeVisible();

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
      await playOfflineMatch(page);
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
