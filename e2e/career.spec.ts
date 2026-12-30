import { expect, test, type Page } from '@playwright/test';
import { breakResult, dropFigures, installOffline, newMatch, press, readyToScore, savedBalls, scoreMatch } from './helpers';

const [ANN, AMY, BEA, BEL] = ['Ann One', 'Amy Two', 'Bea Three', 'Bel Four'];
const record = (page: Page) => page.getByRole('region', { name: 'Career record' });
/** The numbers of a part as "label value". */
const figures = async (page: Page, part: string) => {
  const box = record(page).getByRole('region', { name: part, exact: true });
  await expect(box).toBeVisible();
  return box.locator('dl > div').evaluateAll((all) => all.map((d) => [...d.children].map((c) => c.textContent).join(' ')));
};
async function openPlayer(page: Page, name: string) {
  await page.goto('/players');
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}

test('the player page shows the career record, offline too, and names a broken match (AC-33, AC-40, AC-58, AC-139)', async ({ page, context }) => {
  test.setTimeout(90_000);
  await newMatch(page, [['Team 1', [ANN, AMY]], ['<b>Team</b> 2', [BEA, BEL]]]);
  const url = page.url(), id = new URL(url).searchParams.get('id')!;
  await readyToScore(page); // Ann and Amy bat, Bea bowls
  await openPlayer(page, ANN);
  await expect(record(page)).toContainText('starts after the first finished match');
  await expect(record(page).locator('dl')).toHaveCount(0);

  await page.goto(url);
  await page.getByRole('button', { name: '6 runs' }).click();
  await page.getByRole('button', { name: '4 runs' }).click();
  await press(page, 'Wicket');
  await page.getByRole('button', { name: 'Caught', exact: true }).click();
  await page.getByRole('group', { name: 'Who took the catch' }).getByRole('button', { name: BEL }).click();
  await press(page, 'Confirm wicket');
  await readyToScore(page); // Bea and Bel bat, Ann bowls
  await page.getByRole('button', { name: '6 runs' }).click();
  await page.getByRole('button', { name: '5 runs' }).click();
  await expect(page.locator('.board')).toContainText('won by');
  await expect.poll(() => savedBalls(page)).toBe(5);

  await installOffline(page);
  await context.setOffline(true);
  await openPlayer(page, ANN);
  await expect(record(page)).toContainText('1 match');
  expect(await figures(page, 'Batting')).toEqual(['Innings 1', 'Not outs 0', 'Runs 10', 'Balls 3', 'Highest 10', 'Average 10.00', 'Strike rate 333.3', '50s 0', '100s 0', '4s 1', '6s 1', 'Ducks 0']);
  expect(await figures(page, 'Bowling')).toEqual(['Overs 0.2', 'Maidens 0', 'Runs 11', 'Wickets 0', 'Best 0/11', 'Average –', 'Economy 33.00', 'Strike rate –', '3-wkt hauls 0', '5-wkt hauls 0']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await record(page).locator('dt, dd').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))).toEqual([]);
  await openPlayer(page, BEL);
  expect(await figures(page, 'Fielding')).toEqual(['Catches 1', 'Run outs 0', 'Stumpings 0']);
  await expect(record(page)).toContainText('Has not bowled yet.');

  await breakResult(page, id);
  await page.reload();
  const alert = record(page).getByRole('alert');
  await expect(alert).toContainText('The career record cannot be shown');
  await expect(alert.getByRole('link', { name: 'Team 1 v <b>Team</b> 2' })).toHaveAttribute('href', `/match?id=${id}`);
  await expect(record(page).locator('dl')).toHaveCount(0);
});

test('the record opens each time, also when old figures are worked out again (AC-138)', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('cannot be counted')) errors.push(m.text()); });
  await newMatch(page, [['Reds', [ANN, AMY]], ['Blues', [BEA, BEL]]]);
  const id = new URL(page.url()).searchParams.get('id')!;
  await readyToScore(page);
  await scoreMatch(page);
  await openPlayer(page, ANN);
  // Other reads of the page run at the same time. Without inside() in schema.ts about 1 of 5 visits failed.
  for (let i = 0; i < 24; i++) {
    if (i % 2) await dropFigures(page);
    await page.reload();
    expect((await figures(page, 'Batting')).slice(0, 3), `visit ${i + 1}`).toEqual(['Innings 1', 'Not outs 1', 'Runs 3']);
  }
  await breakResult(page, id);
  for (let i = 0; i < 12; i++) {
    await page.reload();
    await expect(record(page).getByRole('alert'), `broken, visit ${i + 1}`).toContainText('Reds v Blues');
  }
  expect(errors).toEqual([]);
});
