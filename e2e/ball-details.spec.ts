import { expect, test, type Page } from '@playwright/test';
import { installOffline, newMatch, press, savedBalls } from './helpers';

const BAT = ['Ann One', 'Amy Two', 'Ada Three'], BOWL = ['Bea Keeper', 'Bel Bowler'];
const next = (page: Page, name: string) => page.locator('.opts').getByRole('button', { name: new RegExp(`^${name}`) }).click();
const run = (page: Page, r: number) => press(page, `${r} runs`);
const feed = (page: Page, i: number) => page.locator('.feed li').nth(i);
const note = (page: Page) => page.getByLabel('Note for this ball (optional)');
const allRun = (page: Page) => page.getByRole('button', { name: 'All run, no boundary' });
const freeHit = (page: Page) => page.getByText('Free hit. The batter can only be run out.');

async function start(page: Page) {
  await newMatch(page, [['Team 1', BAT], ['Team 2', BOWL]], { overs: '2' });
  for (const name of [BAT[0], BAT[1], BOWL[1]]) await next(page, name);
}

test('free hit, a 4 that was run and a note, with the network off (AC-16, AC-17, AC-40, AC-58, AC-75)', async ({ page, context }) => {
  test.setTimeout(60_000);
  await installOffline(page);
  await start(page);
  await context.setOffline(true);

  // A 4 that was run is no four. The switch is only for one ball.
  await allRun(page).click();
  await expect(allRun(page)).toHaveAttribute('aria-pressed', 'true');
  await run(page, 4);
  await expect(allRun(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(feed(page, 0)).toHaveText('0.1Bel Bowler to Ann One, 4 runs');
  await run(page, 4);
  await expect(feed(page, 0)).toHaveText('0.2Bel Bowler to Ann One, FOUR');
  await expect(page.locator('tr', { has: page.locator('td.strike') }).locator('td')).toHaveText(['Ann One', '8', '2', '1', '0', '400']);
  await press(page, 'Bye');
  await expect(allRun(page)).toBeDisabled();
  await press(page, 'Bye');
  await expect(allRun(page)).toBeEnabled();

  // A note with HTML characters is text. It is not cut, and it goes with one ball.
  await expect(freeHit(page)).toHaveCount(0);
  const text = `<img src=x onerror=alert(1)>${'W'.repeat(112)}`;
  await note(page).fill(text);
  await press(page, 'Swap strike');
  await expect(note(page)).toHaveValue(text);
  await press(page, 'No ball');
  await run(page, 0);
  await expect(feed(page, 0).locator('small')).toHaveText(text);
  await expect(page.locator('main img')).toHaveCount(0);
  await expect(note(page)).toHaveValue('');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // The free hit stays after a wide.
  await expect(freeHit(page)).toBeVisible();
  await press(page, 'Wide');
  await run(page, 0);
  await expect(feed(page, 0)).toHaveText('0.3Bel Bowler to Amy Two, free hit, wide');
  await expect(freeHit(page)).toBeVisible();

  // Only a run out, and the note goes with the wicket too.
  await press(page, 'Wicket');
  await expect(page.getByRole('heading', { name: 'Wicket on a free hit' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'How out', exact: true }).getByRole('button')).toHaveText(['Run out']);
  await press(page, 'Not recorded');
  await note(page).fill('  Direct hit  ');
  await press(page, 'Confirm wicket');
  await expect(feed(page, 0).locator('small')).toHaveText('Direct hit');
  await expect(feed(page, 0)).toContainText('free hit, OUT! Amy Two run out');
  await next(page, BAT[2]);
  await expect(freeHit(page)).toHaveCount(0);

  // Undo brings the free hit back, and a new page shows the same.
  await press(page, 'Undo');
  await expect(freeHit(page)).toBeVisible();
  await expect.poll(() => savedBalls(page)).toBe(4);
  await page.reload();
  await expect(freeHit(page)).toBeVisible();
  await expect(feed(page, 1).locator('small')).toHaveText(text);
  // The Overs tab has every note, also of older overs and the first innings.
  await page.getByRole('tab', { name: 'Overs' }).click();
  await expect(page.locator('.orow > small')).toHaveText([`0.3 ${text}`]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the switch and the note wait for the next ball, and Undo clears them (AC-16, AC-75)', async ({ page }) => {
  await start(page);
  await allRun(page).click();
  await note(page).fill('Long chase');
  const kept = async (on: string, text: string) => {
    await expect(allRun(page)).toHaveAttribute('aria-pressed', on);
    await expect(note(page)).toHaveValue(text);
  };
  await press(page, 'Change bowler');
  await next(page, BOWL[0]);
  await kept('true', 'Long chase');
  await press(page, 'Swap strike');
  await kept('true', 'Long chase');
  for (const extra of ['Wide', 'Leg bye']) {
    await press(page, extra);
    await expect(allRun(page)).toBeDisabled();
    await press(page, extra);
  }
  await run(page, 4);
  await expect(feed(page, 0)).toHaveText('0.1Bea Keeper to Amy Two, 4 runsLong chase');
  await allRun(page).click();
  await note(page).fill('Not used');
  await press(page, 'Undo');
  await kept('false', '');
});

test('a note stops at 140 characters, and spaces alone are not stored (AC-75)', async ({ page }) => {
  await start(page);
  await note(page).pressSequentially('123456789 '.repeat(14) + 'more');
  await expect(note(page)).toHaveValue('123456789 '.repeat(14));
  // Numbers in the note do not score.
  await expect(page.getByText('Commentary appears here as you score.')).toBeVisible();
  await note(page).fill('   ');
  await run(page, 1);
  await expect(feed(page, 0)).toHaveText('0.1Bel Bowler to Ann One, 1 run');
  await expect(feed(page, 0).locator('small')).toHaveCount(0);
  await expect(page.getByRole('alert').filter({ hasText: 'not saved' })).toHaveCount(0);
  await expect.poll(() => savedBalls(page)).toBe(1);
});
