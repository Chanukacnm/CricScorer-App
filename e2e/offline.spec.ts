import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, test, type Page } from '@playwright/test';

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

// Live (not undone) balls saved in IndexedDB for the match open in the page.
const savedBalls = (page: Page) =>
  page.evaluate(
    (matchId) =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('CricScorerDB');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction('matchEvents').objectStore('matchEvents').getAll();
          all.onerror = () => reject(all.error);
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result.filter((e) => e.matchId === matchId && e.kind === 'ball' && e.deletedAt === null).length);
          };
        };
      }),
    new URL(page.url()).searchParams.get('id'),
  );

/** First visit: wait until the worker controls the page and has saved every page and file. */
async function installOffline(page: Page) {
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker?.controller !== null);
  await expect(page.getByRole('status').filter({ hasText: 'Online · works offline' })).toBeVisible();
}

/** Picks openers and the bowler until the run buttons show. */
async function readyToScore(page: Page) {
  const four = page.getByRole('button', { name: '4 runs' });
  for (let i = 0; i < 4 && !(await four.isVisible()); i++) {
    await page.locator('.opts button:not([disabled])').first().click();
  }
  await expect(four).toBeVisible();
}

test('with the network off every page opens and a match is created, scored and kept (AC-40)', async ({ page, context }) => {
  await installOffline(page);
  // A saved match made while online.
  await page.getByRole('button', { name: 'Load sample match' }).click();
  await expect(page).toHaveURL(/\/match\?id=/);
  const savedUrl = page.url();
  await expect(page.locator('.score')).toBeVisible();

  await context.setOffline(true);
  // Proof the network is really off, also for the worker: an uncached file cannot load.
  expect(await page.evaluate(() => fetch('/manifest.webmanifest?probe=offline').then(() => 'loaded', () => 'failed'))).toBe('failed');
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

  // A new match, made and scored offline.
  await page.goto('/match?new=1');
  await page.getByLabel('Team 1 name').fill('Offline Owls');
  await page.getByLabel('Team 2 name').fill('Offline Otters');
  await page.getByRole('button', { name: 'Start match' }).click();
  await expect(page).toHaveURL(/\/match\?id=/);
  await readyToScore(page);
  await page.getByRole('button', { name: '4 runs' }).click();
  await expect(page.locator('.score')).toContainText('4/0');
  await expect.poll(() => savedBalls(page)).toBe(1);
  await page.reload();
  await expect(page.locator('.score')).toContainText('4/0');
  await expect(page.getByText('Offline Owls v Offline Otters')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Offline' })).toBeVisible();

  // Back online: the network is used again.
  await context.setOffline(false);
  await expect(page.getByRole('status').filter({ hasText: /^Online/ })).toBeVisible();
  await page.goto('/teams');
  await expect(page.getByRole('heading', { name: 'Teams' })).toBeVisible();
});

test('pages still open offline after the browser is closed and opened again (AC-40)', async ({ baseURL }) => {
  // Starts two full Chrome browsers with a fresh profile; that alone can take 20s+ under a parallel run.
  test.setTimeout(90_000);
  const dir = mkdtempSync(join(tmpdir(), 'cricscorer-offline-'));
  const opts = { channel: 'chrome', baseURL, viewport: test.info().project.use.viewport ?? undefined };
  try {
    const first = await chromium.launchPersistentContext(dir, opts);
    await installOffline(first.pages()[0] ?? (await first.newPage()));
    await first.close();

    const again = await chromium.launchPersistentContext(dir, { ...opts, offline: true });
    try {
      const page = again.pages()[0] ?? (await again.newPage());
      for (const [path, landmark] of PAGES) {
        await page.goto(path);
        await expect(landmark(page)).toBeVisible();
      }
      await expect(page.getByRole('status').filter({ hasText: 'Offline' })).toBeVisible();
    } finally {
      await again.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the worker caches no API or cross-origin responses and clears everything on logout (AC-57)', async ({ page }) => {
  await installOffline(page);
  // /api does not exist until M5; the request must still pass the worker untouched.
  await page.evaluate(() => fetch('/api/sync').catch(() => null));
  // Same file with and without credentials: only the plain request may be cached.
  await page.evaluate(() => fetch('/manifest.webmanifest?probe=auth', { headers: { Authorization: 'Bearer test' } }));
  await page.evaluate(() => fetch('/manifest.webmanifest?probe=plain'));
  const cachedUrls = () =>
    page.evaluate(async () => {
      const urls: string[] = [];
      for (const name of await caches.keys()) {
        for (const req of await (await caches.open(name)).keys()) urls.push(req.url);
      }
      return urls;
    });
  await expect.poll(async () => (await cachedUrls()).some((u) => u.endsWith('probe=plain'))).toBe(true);
  const cached = await cachedUrls();
  expect(cached.filter((u) => u.includes('probe=auth'))).toEqual([]);
  expect(cached.filter((u) => new URL(u).pathname.startsWith('/api/'))).toEqual([]);
  expect(cached.filter((u) => new URL(u).origin !== new URL(page.url()).origin)).toEqual([]);
  expect(await page.evaluate(() => caches.keys())).toEqual(['cricscorer-v2']);

  const reply = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const ch = new MessageChannel();
        ch.port1.onmessage = (e) => resolve(String(e.data));
        navigator.serviceWorker.controller!.postMessage('logout', [ch.port2]);
      }),
  );
  expect(reply).toBe('cleared');
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
});
