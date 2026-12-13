// Full-page screenshots of the main pages for visual review: node scripts/screenshots.mjs [baseURL] [outDir]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:4321';
const out = process.argv[3] ?? 'test-results/screenshots';
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const pages = ['/', '/research/', '/research/pi-crnn-droplet-collision/', '/research/rans-eddy-viscosity-fitting/', '/research/heated-cylinder-wake-pinn/', '/engineering/', '/engineering/simurgh360/', '/projects/', '/lab/', '/lab/airfoil/', '/lab/droplets/', '/lab/pinn/', '/about/', '/cv/', '/contact/', '/404.html'];
const sizes = (process.env.SIZES ?? '1440x900,390x844').split(',').map((s) => s.split('x').map(Number));
const theme = process.env.THEME ?? 'dark';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme);
  const page = await ctx.newPage();
  for (const p of pages) {
    if (only && !only.includes(p)) continue;
    await page.goto(base + p, { waitUntil: 'networkidle' });
    await page.waitForTimeout(p.startsWith('/lab/') ? 2500 : 900);
    const name = (p === '/' ? 'home' : p.replace(/^\/|\/$/g, '').replace(/[/.]/g, '-')) + `-${w}-${theme}.png`;
    await page.screenshot({ path: `${out}/${name}`, fullPage: true });
    console.log(name);
  }
  await ctx.close();
}
await browser.close();
