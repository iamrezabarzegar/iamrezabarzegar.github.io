import { expect, test } from '@playwright/test';
import { sitemapPaths } from './routes';

const paths = sitemapPaths();

test('the sitemap lists every page @cross', () => {
  expect(paths.length).toBeGreaterThanOrEqual(31);
  expect(paths).toContain('/');
  expect(paths).toContain('/research/heated-cylinder-wake-pinn/');
});

test('retired pages are absent from the sitemap and return 404', async ({ request }) => {
  const retired = [
    '/cv/',
    '/research/pi-crnn-droplet-collision/',
    '/research/rans-eddy-viscosity-fitting/',
    '/engineering/simurgh360/',
    '/engineering/odaroo/',
    '/engineering/pexi/',
    '/engineering/mahdiran/',
  ];
  for (const path of retired) {
    expect(paths).not.toContain(path);
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

for (const path of paths) {
  test(`loads ${path} directly, without console errors or failed requests`, async ({ page }) => {
    const errors: string[] = [];
    const failed: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('requestfailed', (r) => failed.push(`${r.url()} ${r.failure()?.errorText}`));
    page.on('response', (r) => {
      if (r.url().startsWith('http://127.0.0.1') && r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
    });
    const res = await page.goto(path, { waitUntil: 'networkidle' });
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page).toHaveTitle(/Reza Barzegar/);
    const canonical = await page.locator('link[rel=canonical]').getAttribute('href');
    expect(canonical).toBe(`https://iamrezabarzegar.github.io${path}`);
    const desc = await page.locator('meta[name=description]').getAttribute('content');
    expect((desc ?? '').length).toBeGreaterThan(60);
    expect(errors, errors.join('\n')).toEqual([]);
    expect(failed, failed.join('\n')).toEqual([]);
  });
}

test('titles and descriptions are unique', async ({ request }) => {
  const titles = new Map<string, string>();
  for (const path of paths) {
    const html = await (await request.get(path)).text();
    const t = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    expect(titles.has(t), `${path} repeats the title of ${titles.get(t)}`).toBe(false);
    titles.set(t, path);
  }
});

test('a path without its trailing slash redirects, like GitHub Pages @cross', async ({ page }) => {
  const res = await page.goto('/research');
  expect(res?.status()).toBe(200);
  expect(new URL(page.url()).pathname).toBe('/research/');
});

test('an unknown path returns the 404 page @cross', async ({ page }) => {
  const res = await page.goto('/no-such-page/');
  expect(res?.status()).toBe(404);
  await expect(page.locator('h1')).toContainText('nothing at this address');
  await page.locator('main').getByRole('link', { name: /^Research/ }).first().click();
  await expect(page).toHaveURL(/\/research\/$/);
});

test('internal links all resolve', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const path of paths) {
    await page.goto(path);
    const hrefs = await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href') ?? ''));
    for (const h of hrefs) seen.add(h.split('#')[0]);
  }
  for (const h of seen) {
    if (!h) continue;
    const res = await request.get(h, { maxRedirects: 0 });
    expect([200, 301], h).toContain(res.status());
  }
});
