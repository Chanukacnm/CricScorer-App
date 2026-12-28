import { expect, test, type Page } from '@playwright/test';
import { installOffline, newCup, press, readyToScore, scoreMatch, startFixture } from './helpers';

const LIONS = 'Red Lions', LONG = 'Wolverhampton'.repeat(3) + 'W', ODD = '<img src=x onerror=alert(1)>';
const table = (page: Page) => page.getByRole('table', { name: 'Points table' });
const cells = (page: Page) => table(page).getByRole('row').evaluateAll((rows) => rows.map((r) => [...r.children].map((c) => c.textContent)));
/** By how many pixels these parts are wider than their place. */
const tooWide = (page: Page, css: string) => page.locator(css).evaluateAll((all) => all.map((e) => e.scrollWidth - e.clientWidth));
const START = 'The table starts after the first finished match.';

/** A tournament with one finished match: LONG beat Red Lions, 7 in 2 balls against 6 in 6 balls. */
async function played(page: Page, others: string[] = []) {
  await newCup(page, [LIONS, LONG, ...others]);
  const cup = page.url();
  await expect(page.getByText(START)).toBeVisible();
  await press(page, 'Teams play once');
  await page.getByRole('link', { name: new RegExp(`${LIONS} v ${LONG}|${LONG} v ${LIONS}`) }).click();
  await startFixture(page, [LIONS, LONG]);
  await readyToScore(page);
  const match = page.url();
  await page.goto(cup);
  await expect(page.getByText(START)).toBeVisible(); // in progress does not count
  await page.goto(match);
  await readyToScore(page);
  await scoreMatch(page);
  await page.goto(cup);
  return { cup, match };
}

test('the table shows a finished match, offline too, and Undo takes it out (AC-113, AC-115, AC-40, AC-58)', async ({ page, context }) => {
  test.setTimeout(60_000);
  const { cup, match } = await played(page, [ODD]);
  const expected = [
    ['Team', 'P', 'W', 'L', 'T', 'NR', 'Pts', 'NRR'],
    [LONG, '1', '1', '0', '0', '0', '2', '+15.000'], // 21.000 - 6.000
    [ODD, '0', '0', '0', '0', '0', '0', '–'],
    [LIONS, '1', '0', '1', '0', '0', '0', '−15.000'],
  ];
  await expect(table(page)).toBeVisible();
  expect(await cells(page)).toEqual(expected);
  await expect(page.locator('main img')).toHaveCount(0);
  expect(await tooWide(page, 'html, .scroll')).toEqual([0, 0]);

  await installOffline(page);
  await context.setOffline(true);
  await page.goto(cup);
  await expect(table(page)).toBeVisible();
  expect(await cells(page)).toEqual(expected);

  await page.goto(match);
  await page.getByRole('button', { name: /Undo/ }).first().click();
  await expect(page.locator('.board')).not.toContainText('won by');
  await page.goto(cup);
  await expect(page.getByText(START)).toBeVisible();
  await expect(table(page)).toHaveCount(0);
});

test('a finished match with a broken record is named, and there is no table (AC-114, SR-31)', async ({ page }) => {
  test.setTimeout(60_000);
  const { match } = await played(page);
  await expect(table(page)).toBeVisible();
  const id = new URL(match).searchParams.get('id')!;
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
  await page.reload();
  const alert = page.getByRole('region', { name: 'Points table' }).getByRole('alert');
  await expect(alert).toContainText('the record of one match is broken');
  expect(await tooWide(page, 'html, .errbar')).toEqual([0, 0]);
  await expect(alert.getByRole('link')).toHaveAttribute('href', `/match?id=${id}`);
  await expect(table(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Fixtures (1)' })).toBeVisible();
});
