import { expect, test, type Page } from '@playwright/test';
import { breakResult, installOffline, newCup, press, readyToScore, scoreMatch, startFixture } from './helpers';

const LONG = 'Wolverhampton'.repeat(3) + 'W', ODD = '<img src=x onerror=alert(1)>', START = 'The leaders start after the first finished match.';
const part = (page: Page) => page.getByRole('region', { name: 'Leaders' });
const rows = (page: Page, list: string) => part(page).getByRole('table', { name: list, exact: true }).locator('tbody tr').evaluateAll((all) => all.map((r) => [...r.children].map((c) => c.textContent)));
/** Parts whose text is wider than their place: it would be cut off. */
const cutOff = (page: Page) => page.locator('main *').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().right > innerWidth || (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && e.tagName !== 'SELECT')).map((e) => `${e.tagName}.${e.className}`));

/** Scores the open fixture: the first team makes 6 in 6 balls, then the second 7 in 2 balls. */
async function playOpen(page: Page, teams: [string, string]) {
  await startFixture(page, teams);
  await readyToScore(page);
  await scoreMatch(page);
  await expect(page.locator('.board')).toContainText('won by');
  return new URL(page.url()).searchParams.get('id')!;
}

test('the lists of a league, offline too (AC-134, AC-40, AC-58)', async ({ page, context }) => {
  test.setTimeout(60_000);
  await newCup(page, [LONG, ODD]);
  const cup = page.url();
  await expect(part(page)).toContainText(START);
  await press(page, 'Teams play once');
  await page.getByRole('link', { name: / v / }).click();
  await playOpen(page, [LONG, ODD]);
  await page.goto(cup);
  const [long, odd] = [LONG, ODD].map((t) => t.slice(0, 10));
  const runs = [['1', `${odd} One${ODD}`, '7 (2 balls)'], ['2', `${long} One${LONG}`, '3 (3 balls)'], ['2', `${long} Two${LONG}`, '3 (3 balls)']];
  await expect(part(page).getByRole('table')).toBeVisible();
  expect(await rows(page, 'Most runs')).toEqual(runs);
  await expect(page.locator('main img')).toHaveCount(0);
  expect(await cutOff(page)).toEqual([]);

  const pick = (list: string) => part(page).getByLabel('List').selectOption({ label: list });
  await pick('Most sixes');
  expect(await rows(page, 'Most sixes')).toEqual([['1', `${odd} One${ODD}`, '1 (2 balls)']]);
  for (const [list, none] of [['Most wickets', 'Nobody has taken a wicket yet.'], ['Best strike rate', 'Nobody has faced 30 balls yet.'], ['Best economy', 'Nobody has bowled 6 overs yet.']]) {
    await pick(list);
    await expect(part(page)).toContainText(none);
    await expect(part(page).getByRole('table')).toHaveCount(0);
  }

  await installOffline(page);
  await context.setOffline(true);
  await page.goto(cup);
  await expect(part(page).getByRole('table')).toBeVisible();
  expect(await rows(page, 'Most runs')).toEqual(runs);
  await part(page).getByRole('link', { name: `${odd} One` }).click();
  await expect(page.getByRole('heading', { name: `${odd} One` })).toBeVisible();

  // An archived player keeps the place, without a link.
  await press(page, 'Archive player');
  await press(page, 'Yes, archive');
  await expect(page).toHaveURL(/\/players$/);
  await page.goto(cup);
  await expect(part(page).getByRole('table')).toBeVisible();
  expect(await rows(page, 'Most runs')).toEqual(runs);
  await expect(part(page).getByRole('table').getByRole('link')).toHaveCount(2);
});

test('the lists of a knockout, and a broken match is named (AC-134, SR-35)', async ({ page }) => {
  test.setTimeout(60_000);
  await newCup(page, ['Red Lions', LONG], 'Knockout');
  const cup = page.url();
  await press(page, 'Make the draw');
  await page.getByRole('link', { name: 'Set up match 1' }).click();
  const drawn = page.getByText('The draw sets the teams.');
  for (const name of ['Red Lions', LONG]) await expect(drawn).toContainText(name); // until they are loaded it says "Team 1 v Team 2"
  const teams = (await drawn.innerText()).split('. The draw')[0].split(' v ') as [string, string];
  const id = await playOpen(page, teams);
  await page.goto(cup);
  await expect(part(page).getByRole('table')).toBeVisible();
  expect((await rows(page, 'Most runs'))[0]).toEqual(['1', `${teams[1].slice(0, 10)} One${teams[1]}`, '7 (2 balls)']);

  await breakResult(page, id);
  await page.reload();
  const alert = part(page).getByRole('alert');
  await expect(alert).toContainText('The leaders cannot be shown, because the record of one match is broken');
  await expect(alert.getByRole('link')).toHaveAttribute('href', `/match?id=${id}`);
  await expect(part(page).getByRole('table')).toHaveCount(0);
  expect(await cutOff(page)).toEqual([]);
});
