import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pages = ['/', '/research/', '/research/pi-crnn-droplet-collision/', '/research/rans-eddy-viscosity-fitting/', '/research/heated-cylinder-wake-pinn/', '/engineering/', '/engineering/simurgh360/', '/projects/', '/lab/', '/lab/airfoil/', '/lab/droplets/', '/lab/pinn/', '/about/', '/cv/', '/contact/', '/404.html'];

for (const theme of ['dark', 'light']) {
  for (const path of pages) {
    test(`axe finds no WCAG A/AA violations on ${path} (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
      await page.goto(path, { waitUntil: 'networkidle' });
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const summary = results.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.nodes[0]?.target.join(' ')} ${v.nodes[0]?.failureSummary?.split('\n')[1] ?? ''}`);
      expect(results.violations, summary.join('\n')).toEqual([]);
    });
  }
}
