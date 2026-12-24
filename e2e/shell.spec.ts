import { expect, test, type Page } from '@playwright/test';
import { calc, dismissal, ovs, sampleMatch } from '../lib/domain/scoring';
import { savedBalls } from './helpers';

const noSideScroll = (page: Page) =>
  page.evaluate(() => document.scrollingElement!.scrollWidth <= window.innerWidth);

// The smallest match the old (cricscorer.v1) version could save: overs 1, two players a side, no balls.
const legacyValue = JSON.stringify({
  m: {
    cfg: { teams: { A: { name: 'Legacy Lions', pl: ['L One', 'L Two'] }, B: { name: 'Legacy Bears', pl: ['B One', 'B Two'] } }, overs: 1, first: 'A' },
    inn: [{ bat: 'A', bowl: 'B', ev: [], st: 0, ns: 1, bw: null, closed: false }],
    result: null,
    sample: false,
  },
  x: null, wk: null, tab: 'live', draft: { tA: 'A', tB: 'B', pA: '', pB: '', ov: '10', first: 'A' }, err: null,
});

test('navigation shows 5 sections with no sideways scroll', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  for (const label of ['Home', 'Matches', 'Tournaments', 'Teams', 'Players']) {
    await expect(nav.getByRole('link', { name: label })).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeDisabled();
  expect(await noSideScroll(page)).toBe(true);
  await nav.getByRole('link', { name: 'Matches' }).click();
  await expect(page.getByRole('heading', { name: 'Matches' })).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
  await page.screenshot({ path: `test-results/nav-${test.info().project.name}.png` });
});

test('empty home, sample match, score a four, reload keeps it (AC-1)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'No matches yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Load sample match' }).click();
  await expect(page).toHaveURL(/\/match\?id=/);
  const score = page.locator('.score');
  await expect(score).toBeVisible();
  const before = (await score.innerText()).match(/^(\d+)\//)![1];
  const balls = await savedBalls(page);
  // After an over ends the next bowler must be chosen first.
  const bowler = page.locator('.opts button:not([disabled])').first();
  if (await bowler.isVisible().catch(() => false)) await bowler.click();
  await page.getByRole('button', { name: '4 runs' }).click();
  await expect(score).toContainText(`${+before + 4}/`);
  await expect.poll(() => savedBalls(page)).toBe(balls + 1);
  await page.reload();
  await expect(score).toContainText(`${+before + 4}/`);
  // Undo removes it again, and that is saved too.
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(score).toContainText(`${before}/`);
  await expect.poll(() => savedBalls(page)).toBe(balls);
  await page.reload();
  await expect(score).toContainText(`${before}/`);
  await page.goto('/');
  await expect(page.getByText('Live matches')).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
});

test('two matches with the same teams reuse the teams', async ({ page }) => {
  for (const n of [1, 2]) {
    await page.goto('/match?new=1');
    await page.getByRole('button', { name: /start/i }).click();
    await expect(page).toHaveURL(/\/match\?id=/);
    await expect(page.locator('.score')).toBeVisible();
    await page.goto('/');
    await expect(page.getByText('Team 1 v Team 2')).toHaveCount(n);
  }
  await page.goto('/teams');
  await expect(page.getByText('Team 1', { exact: true })).toHaveCount(1);
});

test('unknown match id shows Match not found', async ({ page }) => {
  await page.goto('/match?id=00000000-0000-4000-8000-000000000000');
  await expect(page.getByRole('heading', { name: 'Match not found' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go home' })).toBeVisible();
});

test('legacy cricscorer.v1 match moves to IndexedDB and shows on Home', async ({ page }) => {
  await page.addInitScript(v => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('cricscorer.v1', v); } }, legacyValue);
  await page.goto('/');
  await expect(page.getByText('Legacy Lions v Legacy Bears')).toBeVisible();
  expect(await page.evaluate(() => [localStorage.getItem('cricscorer.v1'), localStorage.getItem('cricscorer.v1.migrated') !== null])).toEqual([null, true]);
});

test('a corrupt cricscorer.v1 value shows the banner and is kept', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cricscorer.v1', '{not json'));
  await page.goto('/');
  const banner = page.locator('.errbar');
  await expect(banner).toContainText('It was kept unchanged.');
  expect(await page.evaluate(() => localStorage.getItem('cricscorer.v1'))).toBe('{not json');
});

const seedOld = (page: Page, m: unknown) =>
  page.addInitScript((v) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('cricscorer.v1', v);
  }, JSON.stringify({ m, x: null, wk: null, tab: 'live', draft: { tA: 'A', tB: 'B', pA: '', pB: '', ov: '10', first: 'A' }, err: null }));

test('an old half-played match shows the same score, scorecard and overs after the move (AC-2)', async ({ page }) => {
  const m = sampleMatch();
  await seedOld(page, m);
  await page.goto('/');
  await page.getByRole('link', { name: /Harbour Hawks v Ridge Rovers/ }).click();
  const now = calc(m, 1);
  await expect(page.locator('.score')).toContainText(`${now.tot}/${now.wk}`);
  await expect(page.locator('.score')).toContainText(`${ovs(now.legal)} of ${m.cfg.overs} ov`);

  await page.getByRole('tab', { name: 'Scorecard' }).click();
  for (const k of [0, 1]) {
    const c = calc(m, k), inn = page.locator('.inn').nth(k);
    const rows = await inn.locator('table.stack tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.children].slice(0, 4).map((td) => td.textContent)));
    expect(rows).toEqual(c.order.map((i) => [c.B[i].n, dismissal(c.B[i].out), String(c.B[i].r), String(c.B[i].b)]));
    const bowl = await inn.locator('table').nth(1).locator('tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.children].slice(0, 5).map((td) => td.textContent)));
    expect(bowl).toEqual(c.W.filter((w) => w.bl || w.r).map((w) => [w.n, ovs(w.bl), String(w.m), String(w.r), String(w.w)]));
  }

  await page.getByRole('tab', { name: 'Overs' }).click();
  for (const k of [0, 1]) {
    const c = calc(m, k), all = c.cur.b.length ? [...c.overs, c.cur] : c.overs;
    expect(await page.locator('.inn').nth(k).locator('.bar span').allTextContents()).toEqual(all.map((o) => String(o.r)));
  }
});

test('an old match that cannot be moved is kept and its scorecard can be read', async ({ page }) => {
  const m = sampleMatch();
  m.cfg.teams.B.pl.push('P12', 'P13', 'P14', 'P15', 'P16');
  await seedOld(page, m);
  await page.goto('/');
  await page.getByText('Show the old match scorecard').click();
  const c = calc(m, 0);
  await expect(page.locator('.oldcard')).toContainText(`Harbour Hawks ${c.tot}/${c.wk}`);
  expect(await noSideScroll(page)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('cricscorer.v1') !== null)).toBe(true);
});

for (const [name, block] of [
  ['is missing', () => Object.defineProperty(window, 'indexedDB', { value: undefined })],
  ['refuses to open', () => { IDBFactory.prototype.open = () => { throw new DOMException('blocked', 'SecurityError'); }; }],
] as const) {
  test(`a clear message shows when browser storage ${name}`, async ({ page }) => {
    await page.addInitScript(block);
    for (const path of ['/', '/teams', '/match?id=00000000-0000-4000-8000-000000000000']) {
      await page.goto(path);
      await expect(page.getByRole('alert').filter({ hasText: 'data cannot be saved' })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    }
  });
}
