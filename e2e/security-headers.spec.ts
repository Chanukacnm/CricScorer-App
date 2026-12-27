import { expect, test } from '@playwright/test';

// AC-56 (SR-14): security headers on every page. Supabase origins join connect-src and img-src in M5.
const ROUTES = ['/', '/match', '/matches', '/tournaments', '/tournament', '/teams', '/team', '/players', '/player'];

const directives = (csp: string) =>
  new Map(csp.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
    const [name, ...values] = d.split(/\s+/);
    return [name, values] as const;
  }));

for (const path of ['/', '/match']) {
  test(`security headers on ${path} (AC-56)`, async ({ request }) => {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const h = res.headers();
    const csp = directives(h['content-security-policy'] ?? '');
    expect(csp.get('default-src')).toEqual(["'self'"]);
    expect(csp.get('script-src')).toEqual(["'self'", "'unsafe-inline'"]);
    expect(h['content-security-policy']).not.toContain('unsafe-eval');
    expect(csp.get('style-src')).toEqual(["'self'", "'unsafe-inline'"]);
    expect(csp.get('img-src')).toEqual(["'self'", 'blob:', 'data:']);
    expect(csp.get('font-src')).toEqual(["'self'"]);
    expect(csp.get('connect-src')).toEqual(["'self'"]);
    expect(csp.get('worker-src')).toEqual(["'self'"]);
    expect(csp.get('manifest-src')).toEqual(["'self'"]);
    expect(csp.get('frame-ancestors')).toEqual(["'none'"]);
    expect(csp.get('base-uri')).toEqual(["'self'"]);
    expect(csp.get('form-action')).toEqual(["'self'"]);
    expect(csp.get('object-src')).toEqual(["'none'"]);
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()');
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['strict-transport-security']).toMatch(/^max-age=\d{8,}; includeSubDomains/);
  });
}

test('the service worker script keeps its no-cache headers and gets the CSP too', async ({ request }) => {
  const h = (await request.get('/sw.js')).headers();
  expect(h['cache-control']).toBe('no-cache, no-store, must-revalidate');
  expect(h['service-worker-allowed']).toBe('/');
  expect(h['content-security-policy']).toContain("default-src 'self'");
});

test('no CSP violations on any page', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Content-Security-Policy|CSP/i.test(m.text())) violations.push(`${page.url()}: ${m.text()}`);
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) =>
      console.error(`CSP violation: ${e.violatedDirective} blocked ${e.blockedURI}`),
    );
  });
  for (const path of ROUTES) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  // Pages that need data: the match setup, then a real match on the scoring screen.
  await page.goto('/match?new=1');
  await expect(page.getByRole('button', { name: 'Next: playing XI' })).toBeVisible();
  await page.goto('/');
  await page.getByRole('button', { name: 'Load sample match' }).click();
  await expect(page.locator('.score')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(violations).toEqual([]);
});
