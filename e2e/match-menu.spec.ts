import { expect, test, type Page } from '@playwright/test';
import { installOffline, newMatch, press, savedBalls } from './helpers';

const BAT = ['Ann One', 'Amy Two', 'Ada Three'], BOWL = ['Bea Keeper', 'Bel Bowler'];
const next = (page: Page, name: string) => page.locator('.opts').getByRole('button', { name: new RegExp(`^${name}`) }).click();
const run = (page: Page, r: number) => press(page, `${r} runs`);
const score = (page: Page) => page.locator('.score');
const row = (page: Page, name: string) => page.locator('.stack tbody tr').filter({ hasText: name }).locator('td');
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const tab = (page: Page, name: string) => page.getByRole('tab', { name }).click();

async function start(page: Page, bat = BAT) {
  await newMatch(page, [['Team 1', bat], ['Team 2', BOWL]], { overs: '1' });
  for (const name of [bat[0], bat[1], BOWL[1]]) await next(page, name);
}
async function retire(page: Page, name: string, how: 'Retired hurt' | 'Retired out') {
  await press(page, 'More');
  const confirm = page.getByRole('button', { name: 'Retire batter' });
  await expect(confirm).toBeDisabled();
  await page.getByRole('group', { name: 'Who retires' }).getByRole('button', { name }).click();
  await expect(confirm).toBeDisabled();
  await page.getByRole('group', { name: 'How they retire' }).getByRole('button', { name: how }).click();
  await confirm.click();
}
async function penalty(page: Page, team: string) {
  await press(page, 'More');
  await page.getByRole('group', { name: 'Who gets 5 penalty runs' }).getByRole('button', { name: team }).click();
}

test('retire batters and End innings, with the network off (AC-14, AC-40, AC-76, AC-145)', async ({ page, context }) => {
  test.setTimeout(60_000);
  await installOffline(page);
  await start(page);
  await context.setOffline(true);
  await run(page, 2);

  // The menu is open: a number key does not score.
  await press(page, 'More');
  expect(await fits(page)).toBe(true);
  await page.keyboard.press('4');
  await page.keyboard.press('u');
  await expect(score(page)).toContainText('2/0');
  await press(page, 'Back to scoring');

  await retire(page, BAT[0], 'Retired hurt');
  await expect(page.locator('.hint')).toHaveText('Ann One is retired hurt. Who comes in?');
  await expect(page.locator('.opts button')).toHaveText(['Ann Oneretired hurt, 2 (1)', 'Ada Three']);
  await press(page, 'Undo last retirement');
  await expect(page.getByRole('heading', { name: 'Score this ball' })).toBeVisible();
  await retire(page, BAT[0], 'Retired hurt');
  await next(page, BAT[2]);
  await expect(score(page)).toContainText('2/0');
  await tab(page, 'Scorecard');
  await expect(row(page, BAT[0]).nth(1)).toHaveText('retired hurt');
  await tab(page, 'Live');

  // Retired out is a wicket. Now only the hurt batter is left: they come back, or the innings ends.
  await retire(page, BAT[2], 'Retired out');
  await expect(score(page)).toContainText('2/1');
  await expect(page.locator('.hint')).toHaveText('Ada Three is out. Only retired hurt batters are left. Does one come back?');
  await next(page, BAT[0]);
  await run(page, 1);
  await tab(page, 'Scorecard');
  await expect(row(page, BAT[0]).nth(1)).toHaveText('not out');
  await expect(row(page, BAT[2]).nth(1)).toHaveText('retired out');
  await expect(page.locator('.fow')).toHaveText('Fall of wickets: 2/1 (Ada Three, 0.1)');
  await tab(page, 'Live');
  await retire(page, BAT[0], 'Retired hurt');
  await press(page, 'End innings');
  await expect(page.getByText('Team 2 · 2nd innings')).toBeVisible();
  await press(page, 'Undo last end of innings');
  await press(page, 'End innings');

  // The same after a new page.
  await expect.poll(() => savedBalls(page)).toBe(2);
  await expect(page.getByText('Saving…')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Team 2 · 2nd innings')).toBeVisible();
  await expect(page.locator('.chase')).toContainText('target 4');
});

test('penalty runs for each side, in both innings (AC-15, AC-77, AC-145)', async ({ page }) => {
  await start(page, BAT.slice(0, 2));
  // What is chosen for the next ball stays: no ball was bowled.
  await page.getByLabel('Note for this ball (optional)').fill('Ball hit the helmet');
  await press(page, 'Wide');
  await penalty(page, 'Team 1');
  await expect(score(page)).toContainText('5/0');
  await expect(score(page)).toContainText('0.0 of 1 ov');
  await expect(page.getByLabel('Note for this ball (optional)')).toHaveValue('Ball hit the helmet');
  await expect(page.getByRole('button', { name: 'Wide' })).toHaveAttribute('aria-pressed', 'true');
  await press(page, 'Wide');
  await expect(page.getByRole('button', { name: 'Undo last penalty' })).toBeVisible();
  await penalty(page, 'Team 2');
  await expect(page.locator('.chase')).toHaveText('Team 2 will start with 5 penalty runs');
  expect(await fits(page)).toBe(true);
  await run(page, 1);
  await tab(page, 'Scorecard');
  await expect(page.locator('.ext')).toHaveText('Extras5 (wd 0, nb 0, b 0, lb 0, penalty 5)');
  await tab(page, 'Overs');
  await expect(page.getByText('5 penalty runs are in the total, but in no over.')).toBeVisible();
  await tab(page, 'Live');
  await page.getByLabel('Note for this ball (optional)').fill('Not used');
  await retire(page, BAT[0], 'Retired out'); // two players: all out for 6

  await expect(score(page)).toContainText('5/0');
  await expect(page.locator('.chase')).toContainText('Need 2 runs from 6 balls · target 7');
  for (const name of [BOWL[0], BOWL[1]]) await next(page, name);
  // The menu is there between overs too. The innings ended, so the note is gone.
  await penalty(page, 'Team 1');
  await next(page, BAT[0]);
  await expect(page.getByLabel('Note for this ball (optional)')).toHaveValue('');
  await expect(page.locator('.chase')).toContainText('target 12');
  await run(page, 2);
  await penalty(page, 'Team 2');
  await expect(page.locator('.chase.done')).toHaveText('Team 2 won by 1 wicket');
  await press(page, 'Undo last penalty');
  await expect(page.locator('.chase')).toContainText('Need 5 runs from 5 balls · target 12');
  await expect(page.getByRole('alert').filter({ hasText: 'not saved' })).toHaveCount(0);
});
