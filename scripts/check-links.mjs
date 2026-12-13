// Checks every external link in the built site. Run after `npm run build` (needs network access).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = (d, o = []) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p, o);
    else if (p.endsWith('.html')) o.push(p);
  }
  return o;
};
const links = new Map();
for (const f of walk('dist')) {
  for (const m of readFileSync(f, 'utf8').matchAll(/href="(https?:\/\/[^"#]+)/g)) {
    const u = m[1].replace(/&amp;/g, '&');
    if (u.startsWith('https://iamrezabarzegar.github.io')) continue;
    if (!links.has(u)) links.set(u, f.replace(/^dist/, ''));
  }
}
// Sites that refuse automated requests; they are listed, not failed.
const unverifiable = [/linkedin\.com/, /scholar\.google\.com/];
const results = [];
const check = async (u) => {
  for (const method of ['HEAD', 'GET']) {
    try {
      const r = await fetch(u, { method, redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 link-check' }, signal: AbortSignal.timeout(20000) });
      if (r.status < 400 || method === 'GET') return r.status;
    } catch (e) {
      if (method === 'GET') return `error ${e.cause?.code ?? e.name}`;
    }
  }
};
const queue = [...links.keys()];
await Promise.all(
  Array.from({ length: 8 }, async () => {
    while (queue.length) {
      const u = queue.shift();
      results.push([u, await check(u)]);
    }
  }),
);
let failed = 0;
for (const [u, s] of results.sort()) {
  const skip = unverifiable.some((re) => re.test(u));
  const ok = typeof s === 'number' && s < 400;
  if (!ok && !skip) failed++;
  console.log(`${ok ? 'ok  ' : skip ? 'skip' : 'FAIL'} ${s}  ${u}`);
}
console.log(`${results.length} external links, ${failed} failed`);
process.exit(failed ? 1 : 0);
