import { expect, test, type Page } from '@playwright/test';
import { readyToScore, savedBalls } from './helpers';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const round = (page: Page, n: number) => page.getByRole('group', { name: `Round ${n}`, exact: true });
const cards = (page: Page) => page.getByRole('region', { name: /^Fixtures/ }).getByRole('link');

/** A one-over tournament with new teams. The page of the tournament is open after it. */
async function newCup(page: Page, teams: string[]) {
  await page.goto('/tournaments');
  await press(page, 'New tournament');
  await page.getByLabel('Tournament name').fill('Club Cup');
  await page.getByLabel('Start date').fill('2027-01-10');
  await page.getByLabel('Ball type').selectOption('leather');
  await page.getByLabel('Overs').fill('1');
  for (const t of teams) {
    await press(page, 'New team');
    await page.getByLabel('Team name').fill(t);
    await press(page, 'Create team');
  }
  await press(page, 'Create tournament');
  await expect(page.getByRole('heading', { name: 'Fixtures (0)' })).toBeVisible();
}

test('fixtures are made once or twice, shown by round, kept, and removed after a confirm (AC-107, AC-110, AC-58)', async ({ page }) => {
  const odd = '<img src=x onerror=alert(1)>';
  await newCup(page, ['Red Lions', 'Blue Bears', odd]);
  await press(page, 'Teams play once');
  const title = page.getByRole('heading', { name: /^Fixtures/ });
  await expect(title).toHaveText('Fixtures (3)');
  await expect(title).toBeFocused();
  await page.reload();
  await expect(cards(page)).toHaveCount(3);
  await expect(page.locator('main img')).toHaveCount(0);
  const resting: string[] = [];
  for (const n of [1, 2, 3]) {
    await expect(round(page, n).getByRole('link')).toHaveText([/ v .*No date yet · Not started/]);
    resting.push(await round(page, n).getByText('No match in this round:').innerText());
  }
  expect(resting.sort()).toEqual(['Red Lions', 'Blue Bears', odd].map((t) => `No match in this round: ${t}`).sort());

  await press(page, 'Remove all fixtures');
  await expect(page.getByRole('button', { name: 'Keep fixtures' })).toBeFocused();
  await press(page, 'Keep fixtures');
  await expect(title).toBeFocused();
  await expect(cards(page)).toHaveCount(3);
  await press(page, 'Remove all fixtures');
  await press(page, 'Yes, remove');
  await expect(title).toHaveText('Fixtures (0)');
  await press(page, 'Teams play twice');
  await expect(title).toHaveText('Fixtures (6)');
  await expect(round(page, 6)).toBeVisible();
});

test('a fixture gets a date, ground and other teams, but keeps the overs and ball (AC-108, AC-112)', async ({ page }) => {
  await newCup(page, ['Red Lions', 'Blue Bears', 'Green Goats']);
  const cup = page.url();
  // This team is not in the tournament.
  await page.goto('/teams');
  await press(page, 'New team');
  await page.getByLabel('Team name').fill('Other Owls');
  await press(page, 'Create team');
  await expect(page).toHaveURL(/\/team\?id=/);
  await page.goto(cup);
  await press(page, 'Teams play once');
  await round(page, 2).getByRole('link').click();
  await expect(page.getByRole('heading', { name: 'Teams and details' })).toBeVisible();
  await expect(page.getByText('Overs per innings: 1. Ball: Leather ball. The tournament sets these.')).toBeVisible();
  await expect(page.getByLabel(/^Overs/)).toHaveCount(0);
  await expect(page.getByLabel('Ball', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'New team' })).toHaveCount(0);
  const one = page.getByLabel('Team 1', { exact: true }), two = page.getByLabel('Team 2', { exact: true });
  await expect(one.locator('option')).toHaveText(['Choose a team', 'Blue Bears', 'Green Goats', 'Red Lions']);
  await one.selectOption({ label: 'Green Goats' });
  await two.selectOption({ label: 'Green Goats' });
  await press(page, 'Save for later');
  await expect(page.locator('form').getByRole('alert')).toHaveText('Choose two different teams.');
  await two.selectOption({ label: 'Red Lions' });
  await page.getByLabel(/^Ground/).fill('Main Park');
  await page.getByLabel(/^Date and time/).fill('2027-01-12T15:30');
  await press(page, 'Save for later');
  await expect(page).toHaveURL(cup);
  await page.reload();
  await expect(round(page, 2).getByRole('link')).toHaveText([/^Green Goats v Red Lions.*Jan 12, 2027, 3:30.PM · Main Park · Not started/]);
  // A fixture that has not started is not on Home.
  await page.goto('/');
  await expect(page.getByText('Tournament matches that have not started are in Tournaments.')).toBeVisible();
  await expect(page.locator('.mcard')).toHaveCount(0);
});

test('a fixture is started, scored to its result, and blocks changes (AC-109, AC-110, AC-111, AC-112)', async ({ page }) => {
  test.setTimeout(60_000);
  await newCup(page, ['Red Lions', 'Blue Bears']);
  const cup = page.url();
  await press(page, 'Teams play twice');
  await expect(cards(page)).toHaveCount(2);

  // An edit that breaks the fixtures is refused, another one is saved.
  await press(page, 'Edit tournament');
  await page.getByLabel('Overs').fill('2');
  await press(page, 'Save tournament');
  const alert = page.locator('form').getByRole('alert');
  await expect(alert).toHaveText('The teams, overs and ball type cannot change while there are fixtures. Remove the fixtures first.');
  await page.getByLabel('Overs').fill('1');
  await page.getByLabel('Tournament name').fill('Winter Cup');
  await press(page, 'Save tournament');
  await expect(page.getByRole('heading', { name: 'Winter Cup' })).toBeVisible();

  await round(page, 1).getByRole('link').click();
  await press(page, 'Next: playing XI');
  for (const team of ['Red Lions', 'Blue Bears']) {
    const side = page.getByRole('region', { name: team, exact: true });
    await side.getByRole('button', { name: 'Add many names' }).click();
    await page.getByLabel(/^New players/).fill(`${team} One\n${team} Two`);
    await page.getByRole('button', { name: 'Add 2 players' }).click();
    await side.getByLabel('Captain').selectOption({ label: `${team} One` });
    await side.getByLabel('Wicket-keeper').selectOption({ label: `${team} One` });
  }
  await press(page, 'Next: toss');
  await press(page, 'Red Lions');
  await press(page, 'Bat');
  await press(page, 'Start match');
  await readyToScore(page);
  const match = page.url();

  await page.goto(cup);
  await expect(round(page, 1).getByRole('link')).toHaveText([/In progress.*Resume/]);
  await expect(page.getByRole('button', { name: 'Remove all fixtures' })).toHaveCount(0);
  await press(page, 'Edit tournament');
  await page.getByLabel('Ball type').selectOption('tennis');
  await press(page, 'Save tournament');
  await expect(alert).toHaveText('The teams, overs and ball type cannot change after a match has started.');
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Red Lions/ })).toHaveCount(1);

  await page.goto(match);
  await readyToScore(page);
  for (let i = 1; i <= 6; i++) {
    await page.getByRole('button', { name: '1 runs' }).click();
    await expect.poll(() => savedBalls(page)).toBe(i);
  }
  await readyToScore(page);
  await page.getByRole('button', { name: '6 runs' }).click();
  await page.getByRole('button', { name: '1 runs' }).click();
  await expect.poll(() => savedBalls(page)).toBe(8);
  await page.goto(cup);
  await expect(round(page, 1).getByRole('link')).toHaveText([/Blue Bears won by 1 wicket.*View/]);
  await expect(round(page, 2).getByRole('link')).toHaveText([/Not started/]);
  await expect(page.getByRole('button', { name: 'Remove all fixtures' })).toHaveCount(0);
  await page.goto('/');
  await expect(page.locator('.mcard')).toHaveText([/Red Lions v Blue Bears.*Blue Bears won by 1 wicket|Blue Bears v Red Lions.*Blue Bears won by 1 wicket/]);
});

test('fixtures of an archived tournament cannot be opened (SR-30)', async ({ page }) => {
  await newCup(page, ['Red Lions', 'Blue Bears']);
  await press(page, 'Teams play once');
  const address = await cards(page).getAttribute('href');
  await press(page, 'Archive tournament');
  await press(page, 'Yes, archive');
  await expect(page).toHaveURL(/\/tournaments$/);
  await page.goto(address!);
  await expect(page.getByText('The tournament of this match was archived.')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'No matches yet' })).toBeVisible();
});
