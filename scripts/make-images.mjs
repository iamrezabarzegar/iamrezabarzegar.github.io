// Renders public/og/default.png (1200x630) and the PNG icons from HTML, using the site fonts
// and streamlines of the same exact Joukowski solution as the home page. Run after `npm run build`.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const assets = 'dist/_astro/';
const font = (prefix) => readdirSync(assets).find((f) => f.startsWith(prefix) && f.endsWith('.woff2'));
const b64 = (f) => readFileSync(assets + f).toString('base64');
const grotesk = font('space-grotesk-latin-wght-normal');
const inter = font('inter-latin-wght-normal');
const mono = font('ibm-plex-mono-latin-400-normal');
const home = readFileSync('dist/index.html', 'utf8');
const svg = home.match(/<svg viewBox="-3\.3[^"]*"[\s\S]*?<\/svg>/)?.[0] ?? '';
const favicon = readFileSync('src/assets/rb.svg', 'utf8');

const og = `<!doctype html><html><head><style>
@font-face{font-family:G;src:url(data:font/woff2;base64,${b64(grotesk)})}
@font-face{font-family:I;src:url(data:font/woff2;base64,${b64(inter)})}
@font-face{font-family:M;src:url(data:font/woff2;base64,${b64(mono)})}
body{margin:0;width:1200px;height:630px;background:#080d14;color:#e8eef5;font-family:I;overflow:hidden;position:relative}
.viz{position:absolute;right:-112px;top:28px;width:850px;height:565px;opacity:.95;background:#102330;border:1px solid #355a70}
.viz svg{width:100%;height:100%}
.viz path{fill:none;stroke:#a6b4c4;stroke-opacity:.38;stroke-width:1.3;vector-effect:non-scaling-stroke}
.viz path:last-child{fill:#162333;stroke:#e8eef5;stroke-opacity:1;stroke-width:1.6}
.veil{position:absolute;inset:0;background:linear-gradient(90deg,#080d14 38%,rgba(8,13,20,.55) 62%,rgba(8,13,20,0) 80%)}
.t{position:absolute;left:72px;top:76px;width:640px}
.t svg{width:45px;height:45px;margin-bottom:24px}
.k{font-family:M;font-size:20px;letter-spacing:.12em;text-transform:uppercase;color:#82d9e5}
h1{font-family:G;font-weight:600;font-size:92px;letter-spacing:-.035em;line-height:1;margin:28px 0 26px}
p{font-family:G;font-size:34px;line-height:1.25;margin:0;color:#e8eef5}
.u{position:absolute;left:72px;bottom:64px;font-family:M;font-size:22px;color:#8192a6}
</style></head><body><div class="viz">${svg}</div><div class="veil"></div>
<div class="t">${favicon}<div class="k">Computational engineering · Scientific ML</div><h1>Reza Barzegar</h1><p>Physics, computation and engineering software.</p></div>
<div class="u">iamrezabarzegar.github.io</div></body></html>`;

const icon = (size) => `<!doctype html><html><body style="margin:0;background:transparent">${favicon.replace('width="32" height="32"', `width="${size}" height="${size}"`)}</body></html>`;

mkdirSync('public/og', { recursive: true });
writeFileSync('public/favicon.svg', favicon);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(og, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og/default.png' });
for (const [size, name] of [[32, 'favicon-32.png'], [180, 'apple-touch-icon.png']]) {
  const p = await browser.newPage({ viewport: { width: size, height: size } });
  await p.setContent(icon(size));
  await p.screenshot({ path: `public/${name}`, omitBackground: true });
}
await browser.close();
console.log('wrote public/og/default.png, public/favicon-32.png, public/apple-touch-icon.png');
