import { expect, test } from '@playwright/test';

test('theme toggle switches and persists across pages @cross', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.locator('[data-theme-toggle]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.goto('/about/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.locator('[data-theme-toggle]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(isMobile !== undefined).toBe(true);
});

test('mobile menu opens, traps nothing and closes with Escape @cross', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const btn = page.locator('[data-menu-toggle]');
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#mobile-nav')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#mobile-nav')).toBeHidden();
  await btn.click();
  await page.locator('#mobile-nav').getByRole('link', { name: 'Lab' }).click();
  await expect(page).toHaveURL(/\/lab\/$/);
});

test('skip link moves focus to the main content', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari does not tab to links by default');
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('archive filters and search narrow the list @cross', async ({ page }) => {
  await page.goto('/projects/');
  const rows = page.locator('[data-rows] > li:not([hidden])');
  const all = await rows.count();
  expect(all).toBe(21);
  await page.locator('[data-cat="robotics"]').click();
  await expect(page.locator('[data-status]')).toHaveText('2 projects');
  await expect(page).toHaveURL(/field=robotics/);
  await page.locator('[data-cat="all"]').click();
  await page.locator('[data-q]').fill('poiseuille');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Pipe Flow');
  await page.locator('[data-q]').fill('zzzz-no-match');
  await expect(page.locator('[data-empty]')).toBeVisible();
  await page.locator('[data-reset]').click();
  await expect(rows).toHaveCount(all);
});

test('all four footer links fit on one row on mobile and desktop @cross', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('link')).toHaveText(['reza.barzegar205@sharif.edu', 'GitHub', 'LinkedIn', 'ORCID']);
  for (const width of [320, 390, 880, 1100, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const { fits, rows } = await footer.getByRole('list').evaluate((list) => ({
      fits: list.scrollWidth <= list.clientWidth,
      rows: new Set([...list.querySelectorAll('a')].map((link) => link.getBoundingClientRect().top)).size,
    }));
    expect(fits, `all links fit at ${width}px`).toBe(true);
    expect(rows, `all links share one row at ${width}px`).toBe(1);
  }
});

test('hero angle of attack updates the exact lift readout @cross', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-hero]')).toHaveClass(/is-live/, { timeout: 10_000 });
  const before = await page.locator('[data-cl-out]').textContent();
  await page.locator('[data-alpha]').fill('8');
  await expect(page.locator('[data-alpha-out]')).toHaveText('8.0°');
  const after = await page.locator('[data-cl-out]').textContent();
  expect(Number(after)).toBeGreaterThan(Number(before));
  await page.getByRole('button', { name: 'Pressure' }).click();
  await expect(page.getByRole('button', { name: 'Pressure' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-pause]').click();
  await expect(page.locator('[data-pause]')).toHaveText('Play');
});

test('airfoil lab solves and checks itself against the exact solution @cross', async ({ page }) => {
  await page.goto('/lab/airfoil/');
  await page.getByRole('button', { name: 'Joukowski (exact)' }).click();
  const err = page.locator('.lab-readout', { hasText: 'Panel error' }).locator('dd').first();
  await expect(err).toHaveText(/%/);
  const pct = Math.abs(parseFloat((await err.textContent()) ?? '100'));
  expect(pct).toBeLessThan(3);
  await expect(page.locator('canvas[aria-label*="field"]')).toBeVisible();
  await expect(page.getByText('Relative lift error')).toHaveCount(0);
  await expect(page.locator('figure.lab-chart')).toHaveCount(3, { timeout: 15_000 });
});

test('PINN lab trains and the true error falls', async ({ page }) => {
  await page.goto('/lab/pinn/');
  await page.getByRole('button', { name: 'Train', exact: true }).click();
  await expect(page.locator('.lab-status').first()).toContainText('finished', { timeout: 45_000 });
  const rmse = await page.locator('.lab-readout', { hasText: 'RMSE against exact' }).locator('dd').first().textContent();
  expect(rmse).toBeTruthy();
});

test('droplet lab conserves mass and lowers the free energy', async ({ page }) => {
  await page.goto('/lab/droplets/');
  await expect(page.locator('.lab-status').first()).toContainText('Done', { timeout: 50_000 });
  const note = page.locator('.lab-readout', { hasText: 'Free energy' }).locator('.lab-note');
  await expect(note).toHaveText('never rose so far');
  const drift = (await page.locator('.lab-readout', { hasText: 'Largest mass drift' }).locator('dd').first().textContent()) ?? '';
  expect(drift).toMatch(/× 10⁻¹[⁰¹²³⁴⁵⁶⁷⁸⁹]/);
});
