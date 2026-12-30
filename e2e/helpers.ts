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
 * is its captain and keeper. `known`: the teams and players are on this device already, for both sides or for each.
 */
export async function newMatch(page: Page, sides: [string, string[]][], { overs = '1', decision = 'Bat', known = false as boolean | [boolean, boolean] } = {}) {
  const isKnown = (i: number) => (Array.isArray(known) ? known[i] : known);
  await page.goto('/match?new=1');
  for (const [i, [team]] of sides.entries()) {
    const select = page.getByLabel(`Team ${i + 1}`, { exact: true });
    if (isKnown(i)) await select.selectOption({ label: team });
    else {
      await page.getByRole('button', { name: 'New team' }).nth(i).click();
      await page.getByLabel('Team name').fill(team);
      await page.getByRole('button', { name: 'Create team' }).click();
    }
    await expect(select.locator('option:checked')).toHaveText(team);
  }
  await page.getByLabel('Overs per innings').fill(overs);
  await page.getByRole('button', { name: 'Next: playing XI' }).click();
  for (const [i, [team, players]] of sides.entries()) {
    const side = page.getByRole('region', { name: team, exact: true });
    for (const name of players) {
      if (isKnown(i)) await side.getByRole('button', { name }).click();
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

export const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

/** A one-over tournament with new teams. The page of the tournament is open after it. */
export async function newCup(page: Page, teams: string[], format = 'League') {
  await page.goto('/tournaments');
  await press(page, 'New tournament');
  await page.getByLabel('Tournament name').fill('Club Cup');
  await page.getByLabel('Start date').fill('2027-01-10');
  await page.getByLabel('Ball type').selectOption('leather');
  await page.getByLabel('Format').selectOption({ label: format });
  await page.getByLabel('Overs').fill('1');
  for (const t of teams) {
    await press(page, 'New team');
    await page.getByLabel('Team name').fill(t);
    await press(page, 'Create team');
  }
  await press(page, 'Create tournament');
  await expect(page.getByRole('heading', { name: 'Fixtures (0)' })).toBeVisible();
}

/** From the open setup of a fixture: two new players for each team; the first team wins the toss and bats. */
export async function startFixture(page: Page, teams: [string, string]) {
  await press(page, 'Next: playing XI');
  for (const team of teams) {
    const side = page.getByRole('region', { name: team, exact: true });
    await side.getByRole('button', { name: 'Add many names' }).click();
    const names = ['One', 'Two'].map((n) => `${team.slice(0, 10)} ${n}`);
    await page.getByLabel(/^New players/).fill(names.join('\n'));
    await page.getByRole('button', { name: 'Add 2 players' }).click();
    await side.getByLabel('Captain').selectOption({ label: names[0] });
    await side.getByLabel('Wicket-keeper').selectOption({ label: names[0] });
  }
  await press(page, 'Next: toss');
  await press(page, teams[0]);
  await press(page, 'Bat');
  await press(page, 'Start match');
}

/** Scores a one-over match: 6 in 6 balls, then 7 in 2 balls. The team that bats second wins. With `tie`: 6 in 6 balls. */
export async function scoreMatch(page: Page, tie = false) {
  for (let i = 1; i <= 6; i++) {
    await page.getByRole('button', { name: '1 runs' }).click();
    await expect.poll(() => savedBalls(page)).toBe(i);
  }
  await readyToScore(page);
  if (tie) {
    for (let i = 7; i <= 12; i++) {
      await page.getByRole('button', { name: '1 runs' }).click();
      await expect.poll(() => savedBalls(page)).toBe(i);
    }
    return;
  }
  await page.getByRole('button', { name: '6 runs' }).click();
  await page.getByRole('button', { name: '1 runs' }).click();
  await expect.poll(() => savedBalls(page)).toBe(8);
}

/** First visit: wait until the worker controls the page and has saved every page and file. */
export async function installOffline(page: Page) {
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker?.controller !== null);
  await expect(page.getByRole('status').filter({ hasText: 'Online · works offline' })).toBeVisible();
}

/** Removes the saved figures of all matches, as if they came from a version without them. */
export const dropFigures = (page: Page) => page.evaluate(() => new Promise<void>((resolve, reject) => {
  const open = indexedDB.open('CricScorerDB');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction('meta', 'readwrite');
    tx.objectStore('meta').delete(IDBKeyRange.bound('figures:', 'figures;'));
    tx.oncomplete = () => { open.result.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  };
}));

/** Stores a tie as the result of a match that was won: its record does not agree with its balls. */
export async function breakResult(page: Page, id: string) {
  await page.evaluate((matchId) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('CricScorerDB');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('matches', 'readwrite'), store = tx.objectStore('matches');
      const row = store.get(matchId);
      row.onsuccess = () => store.put({ ...row.result, result: { kind: 'tie', text: 'Match tied' } });
      tx.oncomplete = () => { open.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), id);
}
