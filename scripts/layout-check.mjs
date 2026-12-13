// Layout and keyboard checks on the built site (server from scripts/serve-pages.mjs must be running):
// 1. no horizontal overflow on any page at common widths (720 px also stands in for 200% zoom at 1440 px);
// 2. a Tab walkthrough of key pages: every focused element shows a visible focus indicator.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:4321';
const paths = [...readFileSync('dist/sitemap-0.xml', 'utf8').matchAll(/<loc>https:\/\/iamrezabarzegar\.github\.io([^<]*)<\/loc>/g)].map((m) => m[1]);
const widths = [320, 375, 390, 720, 768, 1024, 1440, 1920, 2560];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
let overflow = 0;
for (const w of widths) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' });
  for (const p of paths) {
    await page.goto(base + p, { waitUntil: 'load' });
    await page.waitForTimeout(p.startsWith('/lab/') ? 600 : 50);
    const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (o > 1) {
      overflow++;
      console.log(`overflow ${o}px at ${w}px on ${p}`);
    }
  }
  await page.close();
}
console.log(`overflow check: ${paths.length} pages x ${widths.length} widths, ${overflow} with horizontal overflow`);

let missing = 0;
let total = 0;
for (const p of ['/', '/projects/', '/engineering/thermodynamics-portfolio/', '/research/spectranet/', '/lab/airfoil/', '/lab/heat/', '/lab/pinn/', '/about/']) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base + p, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const seen = new Set();
  for (let i = 0; i < 90; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const visible = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none';
      const label = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('type') || el.tagName).trim().slice(0, 40);
      return { key: el.tagName + ':' + label + ':' + Math.round(el.getBoundingClientRect().top + scrollY), tag: el.tagName, label, visible };
    });
    if (!info || seen.has(info.key)) break;
    seen.add(info.key);
    total++;
    if (!info.visible) {
      missing++;
      console.log(`no visible focus on ${p}: <${info.tag}> ${info.label}`);
    }
  }
  console.log(`${p}: ${seen.size} focus stops`);
  await page.close();
}
console.log(`keyboard walkthrough: ${total} focus stops, ${missing} without a visible indicator`);
await browser.close();
process.exit(overflow || missing ? 1 : 0);
