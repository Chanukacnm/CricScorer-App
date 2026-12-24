import { expect, type Page } from '@playwright/test';

/**
 * Live (not undone) balls saved in IndexedDB for the match open in the page. The scorer shows a
 * ball at once and saves it a moment later, so a test must wait for this before reloading.
 */
export const savedBalls = (page: Page) =>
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

/** Picks batters and the bowler until the run buttons show. */
export async function readyToScore(page: Page) {
  const four = page.getByRole('button', { name: '4 runs' });
  const choice = page.locator('.opts button:not([disabled])').first();
  for (let i = 0; i < 4; i++) {
    await expect(four.or(choice).first()).toBeVisible();
    if (await four.isVisible()) return;
    await choice.click();
  }
  await expect(four).toBeVisible();
}
