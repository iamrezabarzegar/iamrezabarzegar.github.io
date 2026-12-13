# iamrezabarzegar.github.io

Source of my personal website, [iamrezabarzegar.github.io](https://iamrezabarzegar.github.io): research in computational fluid
dynamics and scientific machine learning, engineering and software projects, and a small lab of numerical demonstrations that run in
the browser.

## Stack

- [Astro 7](https://astro.build) with static output, TypeScript and plain CSS with design tokens (dark and light themes).
- React 19 islands on the Airfoil and PINN Lab pages. Heat diffusion and the home-page flow visualization use TypeScript modules.
- KaTeX rendered at build time, self-hosted fonts (Inter, Space Grotesk, IBM Plex Mono, Source Serif 4), responsive AVIF and WebP images.
- Vitest for the numerical code, Playwright with axe-core for pages, routes and accessibility.
- No server, database, tracking or third-party scripts at runtime.

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Install the exact dependency versions from the lockfile (Node 22.23 or newer). |
| `npm run dev` | Local development server. |
| `npm run build` | Production build into `dist/`. |
| `npm run validate` | Content and publication-safety checks. |
| `npm run check` | Astro and TypeScript type checks. |
| `npm run lint` | ESLint. |
| `npm test` | Unit tests of the numerical code against exact and independent results. |
| `npm run test:e2e` | Browser tests on the built site (Chromium, Firefox, WebKit; desktop and mobile). Run `npx playwright install` once first. |
| `npm run links` | Checks every external link in `dist/` (needs network). |
| `npm run layout` | Horizontal-overflow check at nine widths and a keyboard focus walkthrough (needs the local server below). |
| `npm run verify` | Everything above except the link check, in order. |

`node scripts/serve-pages.mjs` serves `dist/` the way GitHub Pages does (trailing-slash redirects, `404.html` with status 404);
`node scripts/screenshots.mjs` captures full-page screenshots for review; `node scripts/make-images.mjs` renders the social preview
image and PNG icons after a build.

## Layout

```
src/
  content/projects/   one YAML file per project (schema in src/content.config.ts)
  assets/projects/    figures, optimized at build time
  pages/              routes; research/[slug] etc. come from [section]/[slug].astro
  components/         layout pieces, diagrams, charts, the hero
  islands/, workers/  React Lab demonstrations and their Web Workers
  lib/                numerical code shared by the pages, the Lab and the tests
  styles/             tokens and global styles
tests/unit/           Vitest
tests/e2e/            Playwright
deploy/               the GitHub Actions workflow (see docs/DEPLOYMENT.md)
docs/                 maintenance, deployment and verification notes
```

## Documentation

- [Maintaining the content](docs/MAINTAINING.md): adding or updating a project, a research page, a figure or a Lab demonstration.
- [Deployment](docs/DEPLOYMENT.md): turning on the GitHub Actions deployment.
- [Verification](docs/VERIFICATION.md): what was tested, measured performance and accessibility, and what is withheld.

## License

The code is MIT licensed (see [LICENSE](LICENSE)). The text, figures and research summaries are © Reza Barzegar and are not covered by
the code license.

Reza Barzegar, B.Sc. student in Mechanical Engineering, Sharif University of Technology
