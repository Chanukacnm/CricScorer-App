import { expect, test, type Page } from '@playwright/test';
import { newCup, press, readyToScore, scoreMatch, startFixture } from './helpers';

const LONG = 'Wolverhampton'.repeat(3) + 'W', ODD = '<img src=x onerror=alert(1)>';
const round = (page: Page, name: string) => page.getByRole('group', { name, exact: true });
const place = (page: Page, no: number) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: `Match ${no}`, exact: true }) });
/** The two sides of a match, as shown. */
async function sides(page: Page, no: number) {
  await expect(place(page, no)).toBeVisible();
  return (await place(page, no).locator('div:not(.row)').allInnerTexts()).map((t) => t.replace(' ✓', '')) as [string, string];
}
const title = (page: Page) => page.getByRole('heading', { name: /^Fixtures/ });

async function drawn(page: Page, teams: string[]) {
  await newCup(page, teams, 'Knockout');
  await press(page, 'Make the draw');
  await expect(place(page, 1)).toBeVisible();
  return page.url();
}
/** Starts match `no` from the tournament page and scores it. The first side bats. */
async function playMatch(page: Page, cup: string, no: number, tie = false) {
  await page.goto(cup);
  const teams = await sides(page, no);
  await place(page, no).getByRole('link', { name: `Set up match ${no}` }).click();
  await expect(page.getByText(`${teams[0]} v ${teams[1]}. The draw sets the teams.`)).toBeVisible();
  await expect(page.getByLabel('Team 1', { exact: true })).toHaveCount(0);
  await startFixture(page, teams);
  await readyToScore(page);
  await scoreMatch(page, tie);
  return { teams, match: page.url() };
}

/** Parts whose text is wider than their place: it would be cut off. */
const cutOff = (page: Page) => page.locator('main *').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().right > innerWidth || (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && e.tagName !== 'SELECT')).map((e) => `${e.tagName}.${e.className}`));

test('a knockout with a bye: draw, remove, draw again, walk-over and back (AC-28, AC-116, AC-117, AC-121, AC-58)', async ({ page }) => {
  await newCup(page, [LONG, 'Blue Bears', ODD], 'Knockout');
  await expect(page.getByText('· Knockout ·')).toBeVisible();
  await expect(page.getByText(/^Points/)).toHaveCount(0);
  await press(page, 'Edit tournament');
  await expect(page.getByLabel('Points for a win')).toHaveCount(0);
  await page.getByLabel('Format').selectOption({ label: 'League' });
  await expect(page.getByLabel('Points for a win')).toHaveValue('2');
  await press(page, 'Cancel');

  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await press(page, 'Make the draw');
  await expect(title(page)).toBeFocused();
  await expect(round(page, 'Semi-finals').getByText('No match in this round')).toHaveCount(1);
  await expect(round(page, 'Final')).toContainText('Winner of match 1');
  const shown = [...await sides(page, 1), await round(page, 'Semi-finals').locator('.place > b').innerText()];
  expect(shown.sort()).toEqual([LONG, 'Blue Bears', ODD].sort());
  expect(errors).toEqual([]); // the bracket is never shown as broken for a moment
  await expect(page.locator('main img')).toHaveCount(0);
  await press(page, 'Remove all fixtures');
  await press(page, 'Yes, remove');
  await press(page, 'Make the draw');

  const [first, second] = await sides(page, 1);
  const walkOver = place(page, 1).getByRole('button', { name: 'Walk-over in match 1' });
  await walkOver.click();
  await expect(place(page, 1).getByRole('button', { name: 'Cancel' })).toBeFocused();
  await press(page, 'Cancel');
  await expect(place(page, 1).getByRole('heading')).toBeFocused();
  await walkOver.click();
  await place(page, 1).getByRole('button', { name: second, exact: true }).click();
  await expect(place(page, 1)).toContainText(`${second} won by walk-over`);
  await expect(place(page, 1)).toContainText(`${second} ✓`);
  expect(await sides(page, 2)).toContain(second);
  await press(page, 'Undo walk-over');
  await expect(round(page, 'Final')).toContainText('Winner of match 1');
  await expect(place(page, 2).getByRole('link')).toHaveCount(0);
  await walkOver.click();
  await place(page, 1).getByRole('button', { name: first, exact: true }).click();
  await expect(round(page, 'Final')).toContainText(first);
});

test('two teams change places in the draw (AC-122, AC-124, AC-58)', async ({ page }) => {
  await drawn(page, [LONG, 'Blue Bears', ODD]);
  const bye = round(page, 'Semi-finals').locator('.place > b'), rested = await bye.innerText(), [one, two] = await sides(page, 1);
  const form = page.getByRole('form', { name: 'Swap two teams' });
  const [first, second] = [form.getByLabel('First team'), form.getByLabel('Second team')];
  await press(page, 'Swap two teams');
  await expect(first).toBeFocused();
  await expect(page.getByRole('button', { name: 'Remove all fixtures' })).toHaveCount(0);
  await press(page, 'Cancel');
  await expect(title(page)).toBeFocused();

  // The two teams of a match are refused, with a message.
  await press(page, 'Swap two teams');
  await first.selectOption({ label: one });
  await expect(second.getByRole('option', { name: one })).toHaveCount(0);
  await press(page, 'Swap teams'); // no second team yet: the form stays
  await expect(second).toBeFocused();
  await second.selectOption({ label: two });
  expect(await cutOff(page)).toEqual([]);
  await press(page, 'Swap teams');
  await expect(page.getByRole('alert').filter({ hasText: 'These two teams play each other already.' })).toBeVisible();
  expect(await sides(page, 1)).toEqual([one, two]);

  await press(page, 'Swap two teams');
  await first.selectOption({ label: rested });
  await second.selectOption({ label: two });
  await press(page, 'Swap teams');
  await expect(bye).toHaveText(two);
  await expect(title(page)).toBeFocused();
  await expect(form).toHaveCount(0);
  await expect(page.getByText('These two teams play each other already.')).toHaveCount(0);
  expect(await sides(page, 1)).toEqual([one, rested]);
  await expect(page.locator('main img')).toHaveCount(0);
  await page.reload();
  await expect(bye).toHaveText(two);

  // The form is open in two tabs: the second swap would take the first one back, so it is refused.
  const other = await page.context().newPage();
  await other.goto(page.url());
  for (const p of [page, other]) {
    await press(p, 'Swap two teams');
    await p.getByLabel('First team').selectOption({ label: one });
    await p.getByLabel('Second team').selectOption({ label: two });
  }
  await press(other, 'Swap teams');
  await expect(bye).toHaveText(one); // this tab shows the new draw
  await press(page, 'Swap teams');
  await expect(page.getByRole('alert').filter({ hasText: 'The draw has changed.' })).toBeVisible();
  await expect(bye).toHaveText(one);
  await other.close();

  // A walk-over closes an open form, and it stays closed after "Undo walk-over".
  await press(page, 'Swap two teams');
  await press(page, 'Walk-over in match 1');
  await place(page, 1).getByRole('button', { name: two, exact: true }).click();
  await expect(page.getByRole('button', { name: 'Undo walk-over' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Swap two teams' })).toHaveCount(0);
  await press(page, 'Undo walk-over');
  await expect(page.getByRole('button', { name: 'Swap two teams' })).toBeVisible();
  await expect(form).toHaveCount(0);
});

test('winners move on to the final, a tie asks, and Undo is refused after the next start (AC-28, AC-118, AC-119, AC-121)', async ({ page }) => {
  test.setTimeout(120_000);
  const cup = await drawn(page, ['Red Lions', 'Blue Bears', 'Green Goats']);
  const semi = await playMatch(page, cup, 1);
  await expect(page.locator('.board')).toContainText(`${semi.teams[1]} won by`);
  await page.getByRole('link', { name: '← Tournament' }).click();
  await expect(place(page, 1)).toContainText(`${semi.teams[1]} ✓`);
  expect(await sides(page, 2)).toContain(semi.teams[1]);

  // Undo while the final has not started: the final waits again.
  await page.goto(semi.match);
  await press(page, 'Undo last ball');
  await expect(page.locator('.board')).not.toContainText('won by');
  await page.goto(cup);
  await expect(round(page, 'Final')).toContainText('Winner of match 1');
  await page.goto(semi.match);
  await page.getByRole('button', { name: '1 runs' }).click();
  await expect(page.locator('.board')).toContainText('won by');
  await expect(page.locator('.saving')).toHaveCount(0);

  // The final. The players of the semi-final winner are in the squad already.
  await page.goto(cup);
  const teams = await sides(page, 2);
  await place(page, 2).getByRole('link').click();
  await press(page, 'Next: playing XI');
  for (const team of teams) {
    const side = page.getByRole('region', { name: team, exact: true }), names = ['One', 'Two'].map((n) => `${team.slice(0, 10)} ${n}`);
    if (team === semi.teams[1]) for (const n of names) await side.getByRole('button', { name: n }).click();
    else {
      await side.getByRole('button', { name: 'Add many names' }).click();
      await page.getByLabel(/^New players/).fill(names.join('\n'));
      await press(page, 'Add 2 players');
    }
    await side.getByLabel('Captain').selectOption({ label: names[0] });
    await side.getByLabel('Wicket-keeper').selectOption({ label: names[0] });
  }
  await press(page, 'Next: toss');
  await press(page, teams[0]);
  await press(page, 'Bat');
  await press(page, 'Start match');
  await readyToScore(page);
  const final = page.url();

  // The final has started: the semi-final keeps its result.
  await page.goto(semi.match);
  await press(page, 'Undo last ball');
  await expect(page.getByRole('alert').filter({ hasText: 'The next match of the winner has started' })).toBeVisible();
  await expect(page.locator('.board')).toContainText('won by');

  await page.goto(final);
  await readyToScore(page);
  await scoreMatch(page, true);
  await expect(page.locator('.board')).toContainText('Match tied');
  await expect(page.getByText('Choose there who goes through.')).toBeVisible();
  await page.getByRole('link', { name: '← Tournament' }).click();
  const ask = page.getByRole('group', { name: 'Who goes through from match 2?' });
  await expect(page.getByText('Winner of the tournament:')).toHaveCount(0);
  await ask.getByRole('button', { name: teams[1] }).click();
  await expect(page.getByText('Winner of the tournament:')).toHaveText(`Winner of the tournament: ${teams[1]}`);
  await press(page, 'Choose again');
  await ask.getByRole('button', { name: teams[0] }).click();
  await page.reload();
  await expect(page.getByText('Winner of the tournament:')).toHaveText(`Winner of the tournament: ${teams[0]}`);
});

test('a match won by walk-over has no scorecard, and a broken bracket shows an error', async ({ page }) => {
  const cup = await drawn(page, [LONG, 'Blue Bears']);
  await expect(page.getByRole('button', { name: 'Remove all fixtures' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Swap two teams' })).toHaveCount(0); // 2 teams: nothing to swap
  const address = await place(page, 1).getByRole('link').getAttribute('href');
  expect(await cutOff(page)).toEqual([]);
  await press(page, 'Walk-over in match 1');
  expect(await cutOff(page)).toEqual([]);
  await place(page, 1).getByRole('button', { name: LONG }).click();
  await expect(page.getByText('Winner of the tournament:')).toHaveText(`Winner of the tournament: ${LONG}`);
  expect(await cutOff(page)).toEqual([]);
  await page.goto(address!);
  await expect(page.getByRole('heading', { name: `${LONG} won by walk-over` })).toBeVisible();
  expect(await cutOff(page)).toEqual([]);
  await page.getByRole('link', { name: 'Back to the tournament' }).click();
  await expect(page).toHaveURL(cup);
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('CricScorerDB');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('matches', 'readwrite'), store = tx.objectStore('matches'), all = store.getAll();
      all.onsuccess = () => store.put({ ...all.result[0], bracketSlot: 5 });
      tx.oncomplete = () => { open.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  await page.reload();
  await expect(page.getByText('The bracket cannot be shown, because its record is broken.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Teams (2)' })).toBeVisible();
});
