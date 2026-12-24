import { expect, test, type Page } from '@playwright/test';
import { readyToScore, savedBalls } from './helpers';

/** Keeps the events table locked, so saves wait, until the returned function is called. */
async function holdSaves(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('CricScorerDB');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const store = open.result.transaction('matchEvents', 'readwrite').objectStore('matchEvents');
          const w = window as unknown as { release?: boolean };
          w.release = false;
          const spin = () => {
            if (w.release) return open.result.close();
            store.count().onsuccess = spin;
          };
          store.count().onsuccess = () => { spin(); resolve(); };
        };
      }),
  );
  return () => page.evaluate(() => { (window as unknown as { release?: boolean }).release = true; });
}

async function openSample(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Load sample match' }).click();
  await expect(page).toHaveURL(/\/match\?id=/);
  await readyToScore(page);
  await expect(page.locator('.saving')).toHaveCount(0);
  return +(await page.locator('.score').innerText()).match(/^(\d+)\//)![1];
}

test('a ball that is not saved yet shows Saving, and the browser asks before closing', async ({ page }) => {
  const before = await openSample(page);
  const balls = await savedBalls(page);
  const release = await holdSaves(page);
  await page.getByRole('button', { name: '4 runs' }).click();
  await expect(page.locator('.score')).toContainText(`${before + 4}/`);
  await expect(page.locator('.saving')).toBeVisible();

  const dialog = page.waitForEvent('dialog');
  await page.close({ runBeforeUnload: true });
  const asked = await dialog;
  expect(asked.type()).toBe('beforeunload');
  await asked.dismiss();

  await release();
  await expect(page.locator('.saving')).toHaveCount(0);
  expect(await savedBalls(page)).toBe(balls + 1);
});

test('two tabs on one match: scores follow each other and no ball is lost without a message', async ({ page, context }) => {
  const before = await openSample(page);
  const balls = await savedBalls(page);
  const other = await context.newPage();
  await other.goto(page.url());
  await readyToScore(other);

  // One after the other: the second tab follows.
  await page.getByRole('button', { name: '4 runs' }).click();
  await expect(other.locator('.score')).toContainText(`${before + 4}/`);
  await expect(page.locator('.saving')).toHaveCount(0);

  // At the same moment: one ball is saved, the other tab says that its ball was not.
  const release = await holdSaves(page);
  await page.getByRole('button', { name: '4 runs' }).click();
  await other.getByRole('button', { name: '4 runs' }).click();
  await release();
  const alerts = () => Promise.all([page, other].map((p) => p.getByRole('alert').filter({ hasText: 'scored in another tab' }).count()));
  await expect.poll(async () => (await alerts()).reduce((a, b) => a + b)).toBe(1);
  for (const p of [page, other]) await expect(p.locator('.score')).toContainText(`${before + 8}/`);
  expect(await savedBalls(page)).toBe(balls + 2);

  // The refused tab can go on from the newest score.
  const refused = (await alerts())[0] ? page : other;
  await refused.getByRole('button', { name: '1 runs' }).click();
  for (const p of [page, other]) await expect(p.locator('.score')).toContainText(`${before + 9}/`);
});
