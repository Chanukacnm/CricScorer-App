import { expect, test, type Page } from '@playwright/test';
import { newCup, press, readyToScore, scoreMatch, startFixture } from './helpers';

const LONG = 'Wolverhampton'.repeat(3) + 'W', ODD = '<img src=x onerror=alert(1)>';
const region = (page: Page, name: RegExp) => page.getByRole('region', { name });
const table = (page: Page, name: string) => page.getByRole('table', { name, exact: true });
const teamsOf = (page: Page, name: string) => table(page, name).locator('tbody th').allInnerTexts();
/** Parts whose text is wider than their place: it would be cut off. */
const cutOff = (page: Page) => page.locator('main *').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().right > innerWidth || (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && e.tagName !== 'SELECT')).map((e) => `${e.tagName}.${e.className}`));

async function choose(page: Page, team: string, group: string) {
  const select = page.getByLabel(team, { exact: true });
  await select.selectOption({ label: group });
  await expect(select.locator('option:checked')).toHaveText(group);
}

test('groups, their tables, and a knockout with a question for level teams (AC-125 to AC-129, AC-58)', async ({ page }) => {
  test.setTimeout(120_000);
  await newCup(page, ['Red Lions', LONG, 'Blue Bears', ODD], 'Groups and knockout');
  const cup = page.url();
  await expect(page.getByText('2 groups. Go through from each group: 2')).toBeVisible();
  await press(page, 'Edit tournament');
  await page.getByLabel('Teams of each group that go through').fill('3');
  await press(page, 'Save tournament');
  await expect(page.locator('form').getByRole('alert')).toContainText('The number that goes through must be 1 or more');
  await page.getByLabel('Teams of each group that go through').fill('1');
  await page.getByLabel('Format').selectOption({ label: 'League' });
  for (const format of ['Knockout', 'League']) {
    await page.getByLabel('Format').selectOption({ label: format });
    await expect(page.getByLabel('Number of groups')).toHaveCount(0);
    await expect(page.getByLabel('Teams of each group that go through')).toHaveCount(0);
  }
  await page.getByLabel('Format').selectOption({ label: 'Groups and knockout' });
  await expect(page.getByLabel('Points for a win')).toBeVisible();
  await press(page, 'Save tournament');
  await expect(page.getByText('Go through from each group: 1')).toBeVisible();

  // The group of each team.
  await choose(page, 'Red Lions', 'Group A');
  await press(page, 'Teams play once');
  await expect(page.getByRole('alert').filter({ hasText: 'Choose a group for every team first.' })).toBeVisible();
  await choose(page, LONG, 'Group A');
  await choose(page, 'Blue Bears', 'Group B');
  await choose(page, ODD, 'Group B');
  await expect(page.getByText('Group A: 2 · Group B: 2')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Group A: 2 · Group B: 2')).toBeVisible();
  expect(await cutOff(page)).toEqual([]);
  await expect(region(page, /^Knockout/)).toHaveCount(0);
  await press(page, 'Teams play once');
  await expect(page.getByRole('heading', { name: 'Fixtures (2)' })).toBeFocused();

  await expect(region(page, /^Knockout/)).toContainText('You can make the knockout after the first group match has a result.');

  // A match of group A: only its own teams can be chosen.
  const a = page.getByRole('group', { name: 'Group A, round 1' });
  await expect(page.getByRole('group', { name: 'Group B, round 1' }).getByRole('link')).toHaveCount(1);
  const [first, second] = (await a.locator('b').innerText()).split(' v ') as [string, string];
  await a.getByRole('link').click();
  await expect(page.getByLabel('Team 1', { exact: true }).locator('option')).toHaveText(['Choose a team', 'Red Lions', LONG]);
  await startFixture(page, [first, second]);
  await readyToScore(page);
  await scoreMatch(page);
  await expect(page.locator('.board')).toContainText('won by');
  await page.getByRole('link', { name: '← Tournament' }).click();
  await expect(table(page, 'Group A')).toBeVisible();
  expect(await teamsOf(page, 'Group A')).toEqual([second, first]);
  expect((await teamsOf(page, 'Group B')).sort()).toEqual([ODD, 'Blue Bears'].sort());

  // Group B is not played: both teams are level, so the page asks.
  const knock = region(page, /^Knockout/);
  await expect(knock).toContainText('Group matches without a result: 1. They will not count.');
  await expect(knock.getByRole('group')).toHaveCount(1);
  await expect(knock.getByRole('group')).toContainText('Group B: these teams are level in the table. Who goes through? Choose 1.');
  expect(await cutOff(page)).toEqual([]);
  await press(page, 'Make the knockout');
  await expect(knock.getByRole('alert')).toHaveText('Choose who goes through from the level teams.');
  await knock.getByRole('button', { name: ODD }).click();
  await expect(knock.getByRole('button', { name: ODD })).toHaveAttribute('aria-pressed', 'true');
  await press(page, 'Make the knockout');
  await expect(page.getByRole('heading', { name: 'Knockout (1)' })).toBeFocused();
  const final = knock.getByRole('group', { name: 'Final', exact: true });
  await expect(final).toContainText(second);
  await expect(final).toContainText(ODD);
  await expect(page.locator('main img')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Fixtures (2)' })).toBeVisible();
  expect(await cutOff(page)).toEqual([]);

  // The winner of the knockout does not change the tables.
  await knock.getByRole('button', { name: 'Walk-over in match 1' }).click();
  await knock.getByRole('button', { name: ODD }).click();
  await expect(page.getByText('Winner of the tournament:')).toHaveText(`Winner of the tournament: ${ODD}`);
  await expect(table(page, 'Group B').locator('tbody .n')).toHaveText(['0', '0']);
  await press(page, 'Undo walk-over');

  // The group results are locked until the knockout is removed.
  await a.getByRole('link').click();
  await press(page, 'Undo last ball');
  await expect(page.getByRole('alert').filter({ hasText: 'remove the knockout first' })).toBeVisible();
  await expect(page.locator('.board')).toContainText('won by');
  await page.goto(cup);
  await press(page, 'Remove the knockout');
  await press(page, 'Yes, remove');
  await expect(page.getByRole('heading', { name: 'Knockout (0)' })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Fixtures (2)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Make the knockout' })).toBeVisible();
});
