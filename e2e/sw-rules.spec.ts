import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test, type Page } from '@playwright/test';

// AC-57 (SR-15): the real public/sw.js against a small test site that answers 200 to
// everything, also to /api and from another origin. So a wrong cache rule is really seen.

const listen = (s: Server) =>
  new Promise<string>((r) => s.listen(0, '127.0.0.1', () => r(`http://localhost:${(s.address() as AddressInfo).port}`)));
const close = (s: Server) => new Promise<void>((r) => { s.close(() => r()); s.closeAllConnections(); });

function site() {
  const state = { build: 'one', worker: '' };
  const server = createServer((req, res) => {
    const path = new URL(req.url!, 'http://x').pathname;
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (path === '/sw.js') return res.setHeader('Content-Type', 'text/javascript').end(readFileSync('public/sw.js', 'utf8') + state.worker);
    if (path.startsWith('/_next/')) return res.setHeader('Content-Type', 'text/javascript').end(`// ${path}`);
    if (path === '/api/sync' || path === '/private') return res.setHeader('Content-Type', 'application/json').end('{"secret":1}');
    return res.setHeader('Content-Type', 'text/html').end(`<h1>${path} ${state.build}</h1><script src="/_next/static/${state.build}.js"></script>`);
  });
  return { state, server };
}

/** Installs the worker for a build and waits until it controls the page. */
const install = (page: Page, build: string) =>
  page.evaluate(async (v) => {
    await navigator.serviceWorker.register(`/sw.js?v=${v}`);
    const ready = (w: ServiceWorker | null) => w?.scriptURL.endsWith(`?v=${v}`) && w.state === 'activated';
    while (!ready(navigator.serviceWorker.controller)) await new Promise((r) => setTimeout(r, 20));
  }, build);

const cached = (page: Page) =>
  page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) urls.push(r.url);
    return urls;
  });

test('the worker stores no API, private, signed or cross-origin answer, and logout clears all (AC-57)', async ({ page }) => {
  const a = site(), b = site();
  const [own, foreign] = await Promise.all([listen(a.server), listen(b.server)]);
  try {
    await page.goto(own);
    await install(page, 'one');
    const status = await page.evaluate(async (other) => {
      const get = async (u: string, init?: RequestInit) => (await fetch(u, init)).status;
      return [
        await get('/api/sync'),
        await get('/private'),
        await get('/_next/static/signed.js', { headers: { Authorization: 'Bearer test' } }),
        await get(`${other}/_next/static/foreign.js`),
        await get('/_next/static/posted.js', { method: 'POST' }),
        await get('/_next/static/plain.js'), // last, and the only one that may be stored
      ];
    }, foreign);
    expect(status).toEqual([200, 200, 200, 200, 200, 200]);
    await expect.poll(async () => (await cached(page)).some((u) => u.endsWith('/plain.js'))).toBe(true);
    expect((await cached(page)).filter((u) => /api|private|signed|foreign|posted/.test(u))).toEqual([]);

    const left = await page.evaluate(
      () =>
        new Promise<string[]>((resolve) => {
          const ch = new MessageChannel();
          ch.port1.onmessage = async () => resolve(await caches.keys());
          navigator.serviceWorker.controller!.postMessage('logout', [ch.port2]);
        }),
    );
    expect(left).toEqual([]);
  } finally {
    await Promise.all([close(a.server), close(b.server)]);
  }
});

test('a new deploy replaces the whole offline copy, and offline pages all come from one version', async ({ page }) => {
  const { state, server } = site();
  const own = await listen(server);
  let open = true;
  try {
    await page.goto(own);
    await install(page, 'one');
    // The site is updated, but this browser only opens one page of it before going offline.
    state.build = 'two';
    await page.goto(`${own}/teams`);
    await expect(page.getByRole('heading')).toHaveText('/teams two');
    const pages = () =>
      page.evaluate(async () => {
        const out: string[] = [];
        for (const name of await caches.keys())
          for (const p of ['/', '/match', '/teams', '/player']) out.push(`${name}: ${(await (await caches.match(p, { cacheName: name }))!.text()).match(/<h1>(.*?)<\/h1>/)![1]}`);
        return out;
      });
    expect(await pages()).toEqual(['/', '/match', '/teams', '/player'].map((p) => `cricscorer-one: ${p} one`));
    // The browser finds a changed sw.js for the old address: the saved copy must stay as it is.
    state.worker = '\n// changed';
    await page.evaluate(async () => {
      const reg = (await navigator.serviceWorker.getRegistration())!;
      const old = reg.active;
      await reg.update();
      while (reg.active === old || reg.active?.state !== 'activated') await new Promise((r) => setTimeout(r, 20));
    });
    expect(await pages()).toEqual(['/', '/match', '/teams', '/player'].map((p) => `cricscorer-one: ${p} one`));
    await install(page, 'two');
    expect(await pages()).toEqual(['/', '/match', '/teams', '/player'].map((p) => `cricscorer-two: ${p} two`));
    expect((await cached(page)).filter((u) => u.includes('/_next/')).map((u) => new URL(u).pathname)).toEqual(['/_next/static/two.js']);

    await close(server);
    open = false;
    await page.goto(`${own}/match?id=abc`);
    await expect(page.getByRole('heading')).toHaveText('/match two');
  } finally {
    if (open) await close(server);
  }
});
