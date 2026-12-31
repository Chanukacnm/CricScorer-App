import { expect, test, type Page } from '@playwright/test';
import { installOffline, newCup, newMatch, press, readyToScore, scoreMatch, startFixture } from './helpers';

const done = (page: Page) => page.locator('.chase.done');
const saved = (page: Page) => expect(page.getByText('Saving…')).toHaveCount(0);
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const run = (page: Page, ...runs: number[]) => runs.reduce((p, r) => p.then(() => press(page, `${r} runs`)), Promise.resolve());
const ODD = '<img src=x onerror=alert(1)>';

test('a tie, two super overs and Undo, with the network off (AC-19, AC-40, AC-58, AC-80, AC-81, AC-82, AC-152)', async ({ page, context }) => {
  test.setTimeout(120_000);
  await installOffline(page);
  await newMatch(page, [['Team 1', ['Ann One', 'Amy Two', 'Ada Three', 'Abi Four']], [ODD, ['Bea Keeper', 'Bel Bowler', 'Bo Three', 'Bix Four']]]);
  await context.setOffline(true);
  await readyToScore(page);
  await run(page, 4, 0, 0, 0, 0, 0);
  await readyToScore(page);
  await run(page, 4, 0, 0, 0, 0, 0);
  await expect(done(page)).toHaveText('Match tied');
  await expect(page.getByText(`${ODD} bats first.`)).toBeVisible();
  expect(await fits(page)).toBe(true);

  await press(page, 'Play super over');
  await expect(page.getByText(`${ODD} · Super over, 1st innings`)).toBeVisible();
  await expect(page.locator('.board')).toContainText(`Match: Team 1 4/0, ${ODD} 4/0`);
  await expect(page.getByRole('heading', { name: `Super over batters · ${ODD}` })).toBeVisible();
  await expect(page.locator('main img')).toHaveCount(0);
  await press(page, 'Undo last super over start');
  await expect(done(page)).toHaveText('Match tied');
  await press(page, 'Play super over');
  await readyToScore(page);
  await press(page, 'More');
  await expect(page.getByText('To stop the super over, use Undo until the match is tied again.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'End match' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Reduce overs' })).toHaveCount(0);
  await page.getByRole('group', { name: 'Who retires' }).getByRole('button').first().click();
  await page.getByRole('button', { name: /^Retired hurt/ }).click();
  await press(page, 'Retire batter');
  await page.locator('.opts button', { hasText: 'Bo Three' }).click();
  await run(page, 0);
  await press(page, 'Wicket');
  await press(page, 'Confirm wicket');
  // Three batters were in: only the one who is hurt can come back.
  await expect(page.locator('.opts button')).toHaveCount(1);
  await expect(page.locator('.opts button')).toContainText('retired hurt');
  await press(page, 'End innings');
  await expect(page.locator('.chase')).toHaveText('Need 1 run from 6 balls · target 1');
  await readyToScore(page);
  await run(page, 0, 0, 0, 0, 0, 0);
  await expect(done(page)).toHaveText('Match tied, super over tied');

  await press(page, 'Play another super over');
  await expect(page.getByText('Team 1 · Super over 2, 1st innings')).toBeVisible();
  await readyToScore(page);
  await run(page, 1, 0, 0, 0, 0, 0);
  await readyToScore(page);
  await run(page, 6);
  const won = `Match tied. ${ODD} won super over 2`;
  await expect(done(page)).toHaveText(won);
  await expect(page.getByRole('button', { name: /super over$/ })).toHaveCount(0);
  await saved(page);
  await page.reload();
  await expect(done(page)).toHaveText(won);

  await page.getByRole('tab', { name: 'Scorecard' }).click();
  await expect(page.locator('.inn')).toHaveCount(6);
  await expect(page.locator('.innhd').nth(0)).toHaveText(/^Team 1\s*4\/0 \(1\.0 ov\)$/);
  await expect(page.locator('.innhd').nth(1)).toContainText('4/0 (1.0 ov)');
  await expect(page.locator('.innhd').nth(5)).toContainText(`${ODD} · Super over 2, 2nd innings`);
  expect(await fits(page)).toBe(true);
  await page.getByRole('tab', { name: 'Overs' }).click();
  await expect(page.locator('.inn')).toHaveCount(6);
  expect(await fits(page)).toBe(true);
  await page.goto('/');
  await expect(page.locator('.mcard').filter({ hasText: 'Team 1' })).toContainText(won);
});

test('the winner of a super over goes through in a knockout (AC-150, AC-151)', async ({ page }) => {
  test.setTimeout(90_000);
  const [EELS, FOXES] = ['Eager Eels', 'Fast Foxes'];
  await newCup(page, [EELS, FOXES], 'Knockout');
  const cup = page.url();
  await press(page, 'Make the draw');
  await page.getByRole('link', { name: 'Set up match 1' }).click();
  await startFixture(page, [EELS, FOXES]);
  await readyToScore(page);
  await scoreMatch(page, true);
  await expect(page.getByText('Choose there who goes through.')).toBeVisible();
  await press(page, 'Play super over');
  await readyToScore(page);
  await run(page, 0, 0, 0, 0, 0, 0);
  await readyToScore(page);
  await run(page, 1);
  await expect(done(page)).toHaveText(`Match tied. ${EELS} won the super over`);
  await expect(page.getByText('Choose there who goes through.')).toHaveCount(0);
  await saved(page);
  await page.goto(cup);
  await expect(page.getByText('Winner of the tournament:')).toHaveText(`Winner of the tournament: ${EELS}`);
});
