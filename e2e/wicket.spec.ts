import { expect, test, type Page } from '@playwright/test';
import { installOffline, newMatch, press, savedBalls } from './helpers';

const BAT = ['Ann One', 'Amy Two', 'Ada Three', 'Abi Four', 'Ava Five'], BOWL = ['Bea Keeper', 'Bel Bowler', '<b>Bri</b> Field'];
const group = (page: Page, name: string) => page.getByRole('group', { name, exact: true });
/** "Caught" must not find "Caught and bowled". */
const pick = (page: Page, set: string, name: string) => group(page, set).getByRole('button', { name, exact: name === 'Caught' }).click();
const next = (page: Page, name: string) => page.locator('.opts').getByRole('button', { name: new RegExp(`^${name}`) }).click();
const confirm = (page: Page) => page.getByRole('button', { name: 'Confirm wicket' });

/** Batters 1 and 2 are in, "Bea Keeper" is the keeper. */
async function start(page: Page, bowler = BOWL[1]) {
  await newMatch(page, [['Team 1', BAT], ['Team 2', BOWL]], { overs: '2' });
  for (const name of [BAT[0], BAT[1], bowler]) await next(page, name);
}

test('each wicket keeps its fielder, also with the network off, and the scorecard names them (AC-12, AC-40, AC-58, AC-74, AC-136)', async ({ page, context }) => {
  test.setTimeout(90_000);
  await installOffline(page);
  await start(page);
  await context.setOffline(true);

  // Caught: nobody is chosen for the scorer, and the bowler is not in the list.
  await press(page, 'Wicket');
  await expect(confirm(page)).toBeEnabled(); // bowled has no fielder
  await pick(page, 'How out', 'Caught');
  const catcher = group(page, 'Who took the catch');
  await expect(catcher.getByRole('button')).toHaveText(['Bea Keeperkeeper', '<b>Bri</b> Field', 'Not recorded']);
  await expect(catcher.locator('[aria-pressed=true]')).toHaveCount(0);
  await expect(confirm(page)).toBeDisabled();
  await expect(page.getByText('Choose the fielder, or "Not recorded".')).toBeVisible();
  // Another way to get out clears the choice.
  await catcher.getByRole('button', { name: '<b>Bri</b> Field' }).click();
  await expect(confirm(page)).toBeEnabled();
  await pick(page, 'How out', 'Run out');
  await expect(confirm(page)).toBeDisabled();
  await expect(group(page, 'Who made the run out').getByRole('button')).toHaveCount(4); // the bowler can run a batter out
  await pick(page, 'How out', 'Caught');
  await expect(confirm(page)).toBeDisabled();
  await catcher.getByRole('button', { name: '<b>Bri</b> Field' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await confirm(page).click();
  await next(page, BAT[2]);

  // Caught and bowled asks for nobody.
  await press(page, 'Wicket');
  await group(page, 'How out').getByRole('button', { name: 'Caught and bowled' }).click();
  await expect(page.getByRole('group')).toHaveCount(1);
  await confirm(page).click();
  await next(page, BAT[3]);

  // Stumped: the keeper is offered first.
  await press(page, 'Wicket');
  await pick(page, 'How out', 'Stumped');
  await expect(group(page, 'Who made the stumping').getByRole('button', { name: 'Bea Keeper' })).toHaveAttribute('aria-pressed', 'true');
  await confirm(page).click();
  await next(page, BAT[4]);
  await press(page, 'Wicket');
  await pick(page, 'How out', 'Run out');
  await pick(page, 'Who made the run out', 'Bel Bowler');
  await confirm(page).click();

  await expect.poll(() => savedBalls(page)).toBe(4);
  await page.reload();
  await page.getByRole('tab', { name: 'Scorecard' }).click();
  await expect(page.locator('table.stack').first().locator('td.d')).toHaveText(['c <b>Bri</b> Field b Bel Bowler', 'not out', 'c & b Bel Bowler', 'st †Bea Keeper b Bel Bowler', 'run out (Bel Bowler)']);
});

test('the non-striker is run out on a wide after one run (AC-13)', async ({ page }) => {
  await start(page);
  await press(page, 'Wide');
  await press(page, 'Wicket');
  await expect(group(page, 'How out').getByRole('button')).toHaveText(['Stumped', 'Run out', 'Hit wicket']);
  await pick(page, 'How out', 'Run out');
  await pick(page, 'Who is out', BAT[1]);
  await pick(page, 'Runs completed before the run out', '1');
  await pick(page, 'Who made the run out', 'Not recorded');
  await confirm(page).click();
  // They crossed once, so the new batter faces the next ball.
  await next(page, BAT[2]);
  await expect(page.locator('td.strike')).toHaveText(BAT[2]);
  await page.getByRole('tab', { name: 'Scorecard' }).click();
  await expect(page.locator('.tot').first()).toContainText('2/1 · 0.0 ov');
  await expect(page.locator('.ext').first()).toContainText('2 (wd 2, nb 0, b 0, lb 0)');
  await expect(page.locator('table.stack').first().locator('td.d')).toHaveText(['not out', 'run out', 'not out']);
});

test('a stumping can be stored without a fielder (AC-74)', async ({ page }) => {
  await start(page);
  await press(page, 'Wicket');
  await pick(page, 'How out', 'Stumped');
  await pick(page, 'Who made the stumping', 'Not recorded');
  // The same way to get out again does not bring the keeper back.
  await pick(page, 'How out', 'Stumped');
  await expect(group(page, 'Who made the stumping').locator('[aria-pressed=true]')).toHaveText('Not recorded');
  await confirm(page).click();
  await page.getByRole('tab', { name: 'Scorecard' }).click();
  await expect(page.locator('table.stack').first().locator('td.d').first()).toHaveText('st b Bel Bowler');
});

test('a keeper who bowls is not offered for a stumping (AC-74, AC-136)', async ({ page }) => {
  await start(page, BOWL[0]);
  await press(page, 'Wicket');
  await pick(page, 'How out', 'Stumped');
  const stumper = group(page, 'Who made the stumping');
  await expect(stumper.getByRole('button')).toHaveText([BOWL[1], BOWL[2], 'Not recorded']);
  await expect(stumper.locator('[aria-pressed=true]')).toHaveCount(0);
  await expect(confirm(page)).toBeDisabled();
  await stumper.getByRole('button', { name: BOWL[1] }).click();
  await confirm(page).click();
  await page.getByRole('tab', { name: 'Scorecard' }).click();
  await expect(page.locator('table.stack').first().locator('td.d').first()).toHaveText('st Bel Bowler b Bea Keeper');
});
