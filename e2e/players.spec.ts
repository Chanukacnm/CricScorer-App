import { expect, test, type Page } from '@playwright/test';

// Each test uses its own browser context, so IndexedDB starts empty.

async function newPlayer(page: Page, name: string, jersey?: string) {
  await page.goto('/players');
  await page.getByRole('button', { name: 'New player' }).click();
  await page.getByLabel('Full name').fill(name);
  if (jersey !== undefined) await page.getByLabel(/Jersey number/).fill(jersey);
  await page.getByRole('button', { name: 'Create player' }).click();
}

/** Reads every media row back from IndexedDB: size in bytes, mime, and decoded pixel size. */
async function readMedia(page: Page) {
  return page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((res, rej) => {
      const r = indexedDB.open('CricScorerDB');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const rows: { id: string; blob: Blob; mime: string }[] = await new Promise((res, rej) => {
      const r = db.transaction('media').objectStore('media').getAll();
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    const out = [];
    for (const row of rows) {
      const bmp = await createImageBitmap(row.blob);
      out.push({ id: row.id, bytes: row.blob.size, mime: row.mime, width: bmp.width, height: bmp.height });
      bmp.close();
    }
    return out;
  });
}

async function bigJpeg(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 4000;
    c.height = 3000;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 4000, 3000);
    g.addColorStop(0, '#e33');
    g.addColorStop(0.5, '#3e3');
    g.addColorStop(1, '#33e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4000, 3000);
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = `hsl(${(i * 37) % 360} 70% 50%)`;
      ctx.fillRect((i * 131) % 3800, (i * 97) % 2800, 120, 90);
    }
    const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), 'image/jpeg', 0.8));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
  });
  return Buffer.from(b64, 'base64');
}

test('create a player with all fields, then edit it', async ({ page }) => {
  await page.goto('/players');
  await page.getByRole('button', { name: 'New player' }).click();
  await page.getByLabel('Full name').fill('Arjun Perera');
  await page.getByLabel(/Short name/).fill('Arjun');
  await page.getByLabel('Role').selectOption('all_rounder');
  await page.getByLabel('Batting hand').selectOption('left');
  await page.getByLabel('Bowling style').selectOption({ label: 'Right-arm off-spin' });
  await page.getByLabel(/Jersey number/).fill('18');
  await page.getByRole('button', { name: 'Create player' }).click();
  await expect(page.getByRole('heading', { name: 'Arjun Perera' })).toBeVisible();
  await page.reload(); // read every field back from the database
  await expect(page.getByLabel('Full name')).toHaveValue('Arjun Perera');
  await expect(page.getByLabel(/Short name/)).toHaveValue('Arjun');
  await expect(page.getByLabel('Role')).toHaveValue('all_rounder');
  await expect(page.getByLabel('Batting hand')).toHaveValue('left');
  await expect(page.getByLabel('Bowling style')).toHaveValue('right_arm_off_spin');
  await expect(page.getByLabel(/Jersey number/)).toHaveValue('18');

  await page.getByLabel('Full name').fill('Arjun K Perera');
  await page.getByLabel('Role').selectOption('wicket_keeper');
  await page.getByRole('button', { name: 'Save player' }).click();
  await expect(page.getByRole('heading', { name: 'Arjun K Perera' })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Role')).toHaveValue('wicket_keeper');
  await page.goto('/players');
  await expect(page.getByText('Arjun K Perera')).toBeVisible();
  await expect(page.getByText('Wicket-keeper · #18 · No team')).toBeVisible();
});

test('selects offer exactly the allowed values', async ({ page }) => {
  await page.goto('/players');
  await page.getByRole('button', { name: 'New player' }).click();
  expect(await page.getByLabel('Role').locator('option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value))).toEqual([
    'batter', 'bowler', 'all_rounder', 'wicket_keeper',
  ]);
  expect(await page.getByLabel('Batting hand').locator('option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value))).toEqual([
    'right', 'left',
  ]);
  expect(await page.getByLabel('Bowling style').locator('option').count()).toBe(9);
});

test('jersey outside 0-999 or not a whole number is refused', async ({ page }) => {
  await newPlayer(page, 'Jersey Test', '1000');
  await expect(page.getByText('Jersey number must be a whole number from 0 to 999.')).toBeVisible();
  await expect(page).toHaveURL(/\/players$/);
  await page.getByLabel(/Jersey number/).fill('7.5');
  await page.getByRole('button', { name: 'Create player' }).click();
  await expect(page.getByText('Jersey number must be a whole number from 0 to 999.')).toBeVisible();
  await page.getByLabel(/Jersey number/).fill('999');
  await page.getByRole('button', { name: 'Create player' }).click();
  await expect(page.getByRole('heading', { name: 'Jersey Test' })).toBeVisible();
});

test('archive hides the player; search filters the list', async ({ page }) => {
  await newPlayer(page, 'Kasun Silva');
  await expect(page.getByRole('heading', { name: 'Kasun Silva' })).toBeVisible();
  await newPlayer(page, 'Nuwan Fernando');
  await expect(page.getByRole('heading', { name: 'Nuwan Fernando' })).toBeVisible();
  await page.goto('/players');
  await page.getByLabel('Search players').fill('kasun');
  await expect(page.getByText('Kasun Silva')).toBeVisible();
  await expect(page.getByText('Nuwan Fernando')).toHaveCount(0);
  await page.getByLabel('Search players').fill('zzz');
  await expect(page.getByText('No player matches this search.')).toBeVisible();
  await page.getByLabel('Search players').fill('');
  await page.getByRole('link', { name: /Kasun Silva/ }).click();
  await page.getByRole('button', { name: 'Archive player' }).click();
  await page.getByRole('button', { name: 'Yes, archive' }).click();
  await expect(page).toHaveURL(/\/players$/);
  await expect(page.getByText('Kasun Silva')).toHaveCount(0);
  await expect(page.getByText('Nuwan Fernando')).toBeVisible();
});

test('the player page links to the teams the player is in', async ({ page }) => {
  await page.goto('/teams');
  await page.getByRole('button', { name: 'New team' }).click();
  await page.getByLabel('Team name').fill('Link Team');
  await page.getByRole('button', { name: 'Create team' }).click();
  await page.getByLabel('New player (full name)').fill('Linked Person');
  await page.getByRole('button', { name: 'Add new player' }).click();
  await expect(page.getByRole('button', { name: 'Remove Linked Person from squad' })).toBeVisible();
  await page.goto('/players');
  await expect(page.getByText('Batter · Link Team')).toBeVisible();
  await page.getByRole('link', { name: /Linked Person/ }).click();
  // The list row's own link text also holds the team name, so wait for the player page first.
  await expect(page.getByRole('heading', { name: 'Linked Person' })).toBeVisible();
  await page.getByRole('link', { name: 'Link Team', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Link Team' })).toBeVisible();
});

test('a 4000x3000 JPEG is stored at most 512x512 and 300 KB (AC-7)', async ({ page }) => {
  await page.goto('/players');
  const jpeg = await bigJpeg(page);
  expect(jpeg.length).toBeGreaterThan(100_000);
  await page.getByRole('button', { name: 'New player' }).click();
  await page.getByLabel('Full name').fill('Photo Person');
  await page.getByLabel('Photo (optional)').setInputFiles({ name: 'big.jpg', mimeType: 'image/jpeg', buffer: jpeg });
  await expect(page.locator('form img')).toBeVisible();
  expect(await readMedia(page)).toHaveLength(0); // nothing written before save
  await page.getByRole('button', { name: 'Create player' }).click();
  await expect(page.getByRole('heading', { name: 'Photo Person' })).toBeVisible();
  const media = await readMedia(page);
  expect(media).toHaveLength(1);
  expect(media[0].width).toBeLessThanOrEqual(512);
  expect(media[0].height).toBeLessThanOrEqual(512);
  expect(media[0].bytes).toBeLessThanOrEqual(300 * 1024);
  const firstId = media[0].id;

  // Replacing the photo removes the old media row.
  const second = await bigJpeg(page);
  const oldSrc = await page.locator('form img').getAttribute('src');
  await page.getByLabel('Photo (optional)').setInputFiles({ name: 'two.jpg', mimeType: 'image/jpeg', buffer: second });
  await expect(page.locator('form img')).not.toHaveAttribute('src', oldSrc!); // new image processed
  await page.getByRole('button', { name: 'Save player' }).click();
  await expect(page.getByText('Player saved.')).toBeVisible();
  const after = await readMedia(page);
  expect(after).toHaveLength(1);
  expect(after[0].id).not.toBe(firstId);
});

test('a GIF and a PDF are refused with a message (AC-7)', async ({ page }) => {
  await page.goto('/players');
  await page.getByRole('button', { name: 'New player' }).click();
  const gif = Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(40, 1)]);
  await page.getByLabel('Photo (optional)').setInputFiles({ name: 'a.gif', mimeType: 'image/gif', buffer: gif });
  await expect(page.getByText('Only PNG, JPEG or WebP images are allowed.')).toBeVisible();
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');
  await page.getByLabel('Photo (optional)').setInputFiles({ name: 'a.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.getByText('Only PNG, JPEG or WebP images are allowed.')).toBeVisible();
  await expect(page.locator('form img')).toHaveCount(0);
  expect(await readMedia(page)).toHaveLength(0);
});

test('cancelling the form after picking an image leaves no media row', async ({ page }) => {
  await page.goto('/players');
  const jpeg = await bigJpeg(page);
  await page.getByRole('button', { name: 'New player' }).click();
  await page.getByLabel('Photo (optional)').setInputFiles({ name: 'big.jpg', mimeType: 'image/jpeg', buffer: jpeg });
  await expect(page.locator('form img')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect(await readMedia(page)).toHaveLength(0);
});

test('a player name with HTML shows as text (SR-16)', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  const name = '<img src=x onerror=alert(1)>';
  await newPlayer(page, name);
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await page.goto('/players');
  await expect(page.getByText(name)).toBeVisible();
  await expect(page.locator('main img[src="x"]')).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(dialogs).toEqual([]);
});
