import { expect, test, type Page } from '@playwright/test';
import m1 from './__fixtures__/m1-match.json' with { type: 'json' };
import { readyToScore, savedBalls } from './helpers';

/** Puts the rows that the M1 app stored into the database of this browser. */
const restore = (page: Page) =>
  page.evaluate(
    (rows) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('CricScorerDB');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(Object.keys(rows), 'readwrite');
          for (const [table, list] of Object.entries(rows)) for (const row of list) tx.objectStore(table).put(row);
          tx.onerror = () => reject(tx.error);
          tx.oncomplete = () => { open.result.close(); resolve(); };
        };
      }),
    m1.rows as Record<string, unknown[]>,
  );

test('AC-69: a match half played in the M1 version opens with the same score and can be finished', async ({ page }) => {
  await page.goto('/teams');
  await expect(page.getByText('No teams yet')).toBeVisible();
  await restore(page);
  await page.goto(`/match?id=${m1.rows.matches[0].id}`);

  const score = page.locator('.score');
  await expect(score).toHaveText(m1.score.replace('\n', ''));
  await page.getByRole('tab', { name: 'Scorecard' }).click();
  // The copied text was read at desktop width; the phone layout hides some headings.
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 1280, height: 800 });
  expect(await page.locator('main').innerText()).toBe(m1.card);
  await page.setViewportSize(size);

  await page.getByRole('tab', { name: 'Live' }).click();
  const result = page.locator('p.result');
  const balls = await savedBalls(page);
  let tapped = 0;
  for (; tapped < 60 && !(await result.isVisible()); tapped++) {
    await readyToScore(page);
    await page.getByRole('button', { name: '4 runs' }).click();
  }
  await expect(result).toHaveText(/ won by \d+ wickets?$/);
  await expect.poll(() => savedBalls(page)).toBe(balls + tapped);

  const [text, final] = [await result.innerText(), await score.innerText()];
  await page.reload();
  await expect(result).toHaveText(text);
  await expect(score).toHaveText(final.replace('\n', ''));
});
