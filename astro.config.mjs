// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';

// The site is a GitHub Pages user site, so it is served from the domain root.
export default defineConfig({
  site: 'https://iamrezabarzegar.github.io',
  base: '/',
  trailingSlash: 'always',
  output: 'static',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  integrations: [
    react(),
    sitemap({ filter: (page) => !page.includes('/404') }),
  ],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  image: { responsiveStyles: false },
  vite: {
    worker: { format: 'es' },
  },
});
