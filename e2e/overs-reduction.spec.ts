import { expect, test, type Page } from '@playwright/test';
import { installOffline, newCup, newMatch, press, readyToScore, startFixture } from './helpers';

const score = (page: Page) => page.locator('.score');
const run = (page: Page, r: number) => press(page, `${r} runs`);
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const saved = (page: Page) => expect(page.getByText('Saving…')).toHaveCount(0);
const alert = (page: Page, text: string) => expect(page.getByRole('alert').filter({ hasText: text })).toBeVisible();

async function stop(page: Page, how: 'No result' | 'Abandoned', why: string) {
  await press(page, 'More');
  const end = page.getByRole('button', { name: 'End match' });
  await expect(end).toBeDisabled();
  await page.getByRole('group', { name: 'How the match ends' }).getByRole('button', { name: how }).click();
  await expect(end).toBeDisabled();
  await page.getByLabel('Reason, for example rain').fill(why);
  await end.click();
}

test('fewer overs in both innings, a new target and a no result, with the network off (AC-18, AC-20, AC-40, AC-78, AC-149)', async ({ page, context }) => {
  test.setTimeout(90_000);
  await installOffline(page);
  await newMatch(page, [['Team 1', ['Ann One', 'Amy Two', 'Ada Three']], ['Team 2', ['Bea Keeper', 'Bel Bowler', 'Bo Three']]], { overs: '4' });
  await context.setOffline(true);
  await readyToScore(page);
  await run(page, 6);

  await press(page, 'More');
  expect(await fits(page)).toBe(true);
  await page.getByLabel('New overs for each innings (1 to 3)').fill('4');
  await press(page, 'Reduce overs');
  await alert(page, 'less than 4');
  await page.getByLabel(/^New overs/).fill('1');
  await press(page, 'Reduce overs');
  await expect(score(page)).toContainText('0.1 of 1 ov');
  await press(page, 'Undo last change of overs');
  await expect(score(page)).toContainText('0.1 of 4 ov');
  await press(page, 'More');
  await page.getByLabel(/^New overs/).fill('2');
  await press(page, 'Reduce overs');
  for (let i = 0; i < 5; i++) await run(page, 0);
  await readyToScore(page);
  for (let i = 0; i < 6; i++) await run(page, 0);
  await expect(page.getByText('Team 2 · 2nd innings')).toBeVisible();

  // Between the innings: no batter can retire, and the target must be chosen.
  await press(page, 'More');
  await expect(page.getByRole('heading', { name: 'Retire batter' })).toHaveCount(0);
  await page.getByLabel('New overs for this innings (1)').fill('1');
  const reduce = page.getByRole('button', { name: 'Reduce overs' });
  await expect(reduce).toBeDisabled();
  await page.getByRole('button', { name: 'Keep target' }).click();
  await reduce.click();
  await expect(page.locator('.chase')).toHaveText('Need 7 runs from 6 balls · target 7');
  await press(page, 'Undo last change of overs');
  await press(page, 'More');
  await page.getByLabel(/^New overs/).fill('1');
  await page.getByRole('button', { name: 'New target' }).click();
  await expect(reduce).toBeDisabled();
  await page.getByLabel('New target (runs to win)').fill('5');
  await reduce.click();
  await expect(page.locator('.board')).toContainText('Target revised to 5 from 1 over');
  await expect(page.locator('.chase')).toHaveText('Need 5 runs from 6 balls · target 5');
  await expect(page.locator('.pill').filter({ hasText: 'RRR' })).toHaveText(/RRR\s*5\.00/);
  await page.getByRole('tab', { name: 'Scorecard' }).click();
  await expect(page.getByText('Reduced to 2 overs')).toBeVisible();
  await expect(page.locator('.inn').getByText('Target revised to 5 from 1 over')).toBeVisible();
  await page.getByRole('tab', { name: 'Live' }).click();
  await readyToScore(page);
  await run(page, 1);

  // The reason is plain text.
  const why = '<img src=x onerror=alert(1)> Rain';
  await stop(page, 'No result', why);
  await expect(page.locator('.chase.done')).toHaveText(`No result: ${why}`);
  await expect(page.locator('main img')).toHaveCount(0);
  expect(await fits(page)).toBe(true);
  await saved(page);
  await page.reload();
  await expect(page.locator('.chase.done')).toHaveText(`No result: ${why}`);
  await page.goto('/');
  const card = page.locator('.mcard').filter({ hasText: 'Team 1 v Team 2' });
  await expect(card).toContainText(`No result: ${why}`);
  await expect(card).toContainText('View');
  await card.click();
  await press(page, 'Undo last end of match');
  await run(page, 4);
  await expect(page.locator('.chase.done')).toHaveText('Team 2 won by 2 wickets');
});

test('a match stops before its first ball: no result in the table, and a choice in the knockout (AC-146, AC-147, AC-149)', async ({ page }) => {
  test.setTimeout(120_000);
  const LIONS = 'Red Lions', BEARS = 'Blue Bears';
  await newCup(page, [LIONS, BEARS]);
  const league = page.url();
  await press(page, 'Teams play once');
  await page.locator('.mcard').click();
  await startFixture(page, [LIONS, BEARS]);
  await stop(page, 'Abandoned', 'Wet ground');
  await expect(page.locator('.chase.done')).toHaveText('Match abandoned: Wet ground');
  await saved(page);
  await page.goto(league);
  await expect(page.locator('.mcard')).toContainText('Match abandoned: Wet ground');
  const table = page.locator('table').filter({ hasText: 'NRR' }).locator('tbody tr');
  await expect(table).toHaveCount(2);
  for (const i of [0, 1]) await expect(table.nth(i).locator('td').nth(4)).toHaveText('1'); // P W L T NR

  const [EELS, FOXES] = ['Eager Eels', 'Fast Foxes'];
  await newCup(page, [EELS, FOXES], 'Knockout');
  const knockout = page.url();
  await press(page, 'Make the draw');
  await page.getByRole('link', { name: 'Set up match 1' }).click();
  await startFixture(page, [EELS, FOXES]);
  await stop(page, 'No result', 'Rain');
  await expect(page.getByText('Choose there who goes through.')).toBeVisible();
  await saved(page);
  await page.goto(knockout);
  const ask = page.getByRole('group', { name: 'Who goes through from match 1?' });
  await expect(ask).toContainText('The match has no winner. Who goes through?');
  await ask.getByRole('button', { name: FOXES }).click();
  await expect(page.getByText('Winner of the tournament:')).toHaveText(`Winner of the tournament: ${FOXES}`);
  await press(page, 'Choose again');
  await expect(ask).toBeVisible();
});
