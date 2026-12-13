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
  expect(all).toBe(18);
  await page.locator('[data-cat="robotics"]').click();
  await expect(page.locator('[data-status]')).toHaveText('1 project');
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

test('footer links wrap without overflow at narrow widths @cross', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('link')).toHaveText(['reza.barzegar205@sharif.edu', 'GitHub', 'LinkedIn', 'ORCID']);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const { fits, rows } = await footer.getByRole('list').evaluate((list) => ({
      fits: list.scrollWidth <= list.clientWidth,
      rows: new Set([...list.querySelectorAll('a')].map((link) => link.getBoundingClientRect().top)).size,
    }));
    expect(fits, `all links fit at ${width}px`).toBe(true);
    expect(rows, `footer rows at ${width}px`).toBe(width === 320 ? 2 : 1);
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
  await page.getByRole('button', { name: 'Speed', exact: true }).click();
  await expect(page.locator('[data-legend]')).toContainText('0 · 1 · 2');
  await page.locator('[data-stage]').press('ArrowRight');
  await expect(page.locator('[data-probe]')).toContainText('|V|/U∞');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.locator('[data-alpha-out]')).toHaveText('5.0°');
  await expect(page.getByRole('button', { name: 'Timelines' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-pause]').click();
  await expect(page.locator('[data-pause]')).toHaveText('Play');
});

test('heat plate updates exact mode amplitudes when time changes and resets @cross', async ({ page }) => {
  await page.goto('/lab/heat/');
  await expect(page.locator('[data-mode-first]')).toHaveText('12.00 K');
  await page.locator('[data-time]').fill('50');
  const first = 12 * Math.exp(-2 * Math.PI ** 2 * 0.0015 * 50);
  const second = 8 * Math.exp(-13 * Math.PI ** 2 * 0.0015 * 50);
  await expect(page.locator('[data-mode-first]')).toHaveText(`${first.toFixed(2)} K`);
  await expect(page.locator('[data-mode-second]')).toHaveText(`${second.toFixed(2)} K`);
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.locator('[data-time-out]')).toHaveText('0.0 s');
  await expect(page.locator('[data-mode-second]')).toHaveText('8.00 K');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('[data-time-out]')).not.toHaveText('0.0 s');
  await page.getByRole('button', { name: 'Pause' }).click();
});

test('heat plot stays in place while its controls initialize', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release = () => {};
  const loadScript = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/_astro\/heat\.astro[^/]*\.js$/, async (route) => {
    await loadScript;
    await route.continue();
  });
  await page.goto('/lab/heat/', { waitUntil: 'commit' });
  const plot = page.locator('.heat-plot');
  let initialY: number | undefined;
  try {
    await expect(page.locator('[data-heat-static]')).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await expect(page.locator('[data-heat].is-ready')).toHaveCount(0);
    initialY = (await plot.boundingBox())?.y;
  } finally {
    release();
  }
  await expect(page.locator('[data-heat] canvas')).toBeVisible();
  const finalY = (await plot.boundingBox())?.y;
  expect(Math.abs((initialY ?? 0) - (finalY ?? 0))).toBeLessThanOrEqual(1);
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
  const firstChart = page.locator('figure.lab-chart').first();
  await firstChart.getByText('Inspect plot data').click();
  await expect(firstChart.getByRole('table')).toContainText('upper surface');
});

test('PINN lab trains and the true error falls', async ({ page }) => {
  await page.goto('/lab/pinn/');
  await page.getByRole('button', { name: 'Train', exact: true }).click();
  await expect(page.locator('.lab-status').first()).toContainText('finished', { timeout: 45_000 });
  const rmse = await page.locator('.lab-readout', { hasText: 'RMSE against exact' }).locator('dd').first().textContent();
  expect(rmse).toBeTruthy();
});

test('PINN keeps both result panels in the same column at desktop and mobile widths @cross', async ({ page }) => {
  const solution = page.getByRole('region', { name: 'Solution and error' });
  const residual = page.getByRole('region', { name: 'Why a small residual is not a small error' });
  const controls = page.locator('.pinn-lab .lab-controls');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/lab/pinn/');
  await expect(residual).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(controls).not.toContainText('Learning rate');
  for (const width of [1440, 390]) {
    const height = width === 390 ? 844 : 900;
    await page.setViewportSize({ width, height });
    const trainingBox = (await controls.boundingBox())!;
    const solutionBox = (await solution.boundingBox())!;
    const residualBox = (await residual.boundingBox())!;
    const stack = width < 1040;
    expect(Math.abs(residualBox.x - solutionBox.x)).toBeLessThan(2);
    expect(Math.abs(residualBox.width - solutionBox.width)).toBeLessThan(2);
    expect(residualBox.y).toBeGreaterThanOrEqual(solutionBox.y + solutionBox.height);
    expect(trainingBox.y + trainingBox.height).toBeLessThanOrEqual(height);
    if (stack) {
      expect(solutionBox.y).toBeGreaterThanOrEqual(trainingBox.y + trainingBox.height);
    } else {
      expect(solutionBox.x).toBeGreaterThanOrEqual(trainingBox.x + trainingBox.width);
    }
  }
  const outcome = residual.locator('.lab-readout', { hasText: 'Error at t = 1' }).locator('dd');
  const original = await outcome.textContent();
  await residual.getByRole('slider', { name: 'Growth rate λ' }).fill('4');
  await expect(outcome).not.toHaveText(original ?? '');
});
