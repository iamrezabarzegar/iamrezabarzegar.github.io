import { readFileSync } from 'node:fs';

/** Every page in the built sitemap, as a path. */
export function sitemapPaths(): string[] {
  const xml = readFileSync('dist/sitemap-0.xml', 'utf8');
  return [...xml.matchAll(/<loc>https:\/\/iamrezabarzegar\.github\.io([^<]*)<\/loc>/g)].map((m) => m[1]);
}
