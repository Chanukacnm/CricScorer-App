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

/**
 * Sets up a match in the three steps and starts it. Team 1 wins the toss. The first player of a side
 * is its captain and keeper. `known`: the teams and players are on this device already.
 */
export async function newMatch(page: Page, sides: [string, string[]][], { overs = '1', decision = 'Bat', known = false } = {}) {
  await page.goto('/match?new=1');
  for (const [i, [team]] of sides.entries()) {
    const select = page.getByLabel(`Team ${i + 1}`, { exact: true });
    if (known) await select.selectOption({ label: team });
    else {
      await page.getByRole('button', { name: 'New team' }).nth(i).click();
      await page.getByLabel('Team name').fill(team);
      await page.getByRole('button', { name: 'Create team' }).click();
    }
    await expect(select.locator('option:checked')).toHaveText(team);
  }
  await page.getByLabel('Overs per innings').fill(overs);
  await page.getByRole('button', { name: 'Next: playing XI' }).click();
  for (const [team, players] of sides) {
    const side = page.getByRole('region', { name: team, exact: true });
    for (const name of players) {
      if (known) await side.getByRole('button', { name }).click();
      else await newPlayer(page, team, name);
      await expect(side.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
    }
    await side.getByLabel('Captain').selectOption({ label: players[0] });
    await side.getByLabel('Wicket-keeper').selectOption({ label: players[0] });
  }
  await page.getByRole('button', { name: 'Next: toss' }).click();
  await page.getByRole('button', { name: sides[0][0], exact: true }).click();
  await page.getByRole('button', { name: decision, exact: true }).click();
  await page.getByRole('button', { name: 'Start match' }).click();
  await expect(page).toHaveURL(/\/match\?id=/);
}

/** Makes a player inside the playing XI step. */
export async function newPlayer(page: Page, team: string, name: string) {
  await page.getByRole('region', { name: team, exact: true }).getByRole('button', { name: 'New player' }).click();
  await page.getByLabel('Full name').fill(name);
  await page.getByRole('button', { name: 'Create player' }).click();
}
