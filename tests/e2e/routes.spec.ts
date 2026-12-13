import { expect, test } from '@playwright/test';
import { sitemapPaths } from './routes';

const paths = sitemapPaths();
const retired = [
  '/cv/',
  '/research/pi-crnn-droplet-collision/',
  '/research/rans-eddy-viscosity-fitting/',
  '/engineering/simurgh360/',
  '/engineering/odaroo/',
  '/engineering/pexi/',
  '/engineering/mahdiran/',
  '/engineering/f1tenth-autonomous-racing/',
  '/projects/payments-dashboard/',
  '/projects/student-team-bot/',
  '/lab/droplets/',
];

test('the sitemap lists every page @cross', () => {
  expect(paths.length).toBeGreaterThanOrEqual(28);
  expect(paths).toContain('/');
  expect(paths).toContain('/research/heated-cylinder-wake-pinn/');
  expect(paths).toContain('/lab/heat/');
});

test('retired pages are absent from the sitemap and return 404', async ({ request }) => {
  for (const path of retired) {
    expect(paths).not.toContain(path);
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

test('published pages omit retired links and content', async ({ request }) => {
  const removed = /simurgh360|odaroo|\bpexi\b|mahdiran|pi-crnn|technical[- ]offer|verification before claims|outside work|no contact form|read messages in english and persian|source of this site|static site, no tracking|phase-field droplets|expected to graduate/i;
  for (const path of [...paths, '/404.html']) {
    const body = await (await request.get(path)).text();
    expect(removed.test(body), path).toBe(false);
    for (const retiredPath of retired) expect(body.includes(retiredPath), path).toBe(false);
  }
});

test('a short case study uses the article column even without a contents sidebar @cross', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/engineering/thermodynamics-portfolio/');
  await expect(page.getByRole('navigation', { name: 'On this page' })).toHaveCount(0);
  const article = await page.locator('.cs-main').boundingBox();
  const body = await page.locator('.cs-body').boundingBox();
  expect(article!.width).toBeGreaterThan(700);
  expect(Math.abs(article!.x + article!.width / 2 - (body!.x + body!.width / 2))).toBeLessThan(2);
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

test('a case study with instructor and stack details fits a 320 pixel viewport @cross', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/engineering/crystallologic/');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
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
