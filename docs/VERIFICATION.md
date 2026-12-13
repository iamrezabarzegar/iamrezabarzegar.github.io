# Verification

Checks run on 13 December 2026 on the branch `redesign/computational-portfolio`, in a Linux environment with Node 22.23.4,
Astro 7.5.1 and Playwright 1.66.0 (Chromium, Firefox and WebKit). Commands are in the README; the GitHub Actions workflow in
`deploy/` runs the same ones.

## Build and code

| Check | Result |
| --- | --- |
| `npm run build` | 39 pages, no warnings |
| `npm run validate` | passed: 93 source files, 28 project files; no private-repository links, placeholders, phone numbers, unpublished client names or em dashes |
| `npm run check` | 0 errors, 0 warnings, 0 hints |
| `npm run lint` | 0 problems |
| `npm audit --omit=dev` | 4 moderate advisories, none high or critical. All four are in `css-what`, reached through `svgo`, which Astro uses to optimize SVG at build time. They concern parsing untrusted CSS selectors; the build only processes this repository's own files and nothing from these packages ships to visitors. |
| gitleaks | no leaks in the branch history, `src/` or the built `dist/` |

## Numerical code (`npm test`, 15 tests)

- Exact Joukowski flow: zero circulation at the zero-lift angle; finite, matching speed on both sides of the trailing edge (Kutta condition); no flow through the surface (normal velocity below 2% of the speed); free stream far away; upper-surface parcels reach the trailing edge first.
- Panel method against the exact Joukowski solution: lift within 3% at 130 panels, and the error falls from 60 to 130 to 260 panels.
- NACA sections: zero lift at zero incidence for NACA 0012; lift from circulation and from pressure integration within 2%; NACA 4412 zero-lift angle within 0.1° of −4.30° (thin-airfoil theory: −4.15°); NACA 0012 lift slope within 5% of $2\pi(1 + 0.77\,t/c)$.
- FFT against a direct DFT, and its inverse.
- Cahn–Hilliard: mass drift below 10⁻¹² and free energy never rising over the run; neck width at $t = 0.05$ within one grid cell of an independent NumPy implementation of the same scheme (0.219).
- PINN: analytic gradients through the value and the derivative agree with central finite differences to a relative 10⁻⁵; training from the equation alone reaches an RMSE below 10⁻²; the closed-form residual-to-error formula matches fourth-order Runge–Kutta to 10⁻⁹.

## Browser tests (`npm run test:e2e`, 190 tests, all passed)

| Project | Tests | Scope |
| --- | --- | --- |
| Chromium, desktop 1440 × 900 | 83 | everything below |
| Chromium, mobile (Pixel 7) | 83 | everything below |
| Firefox, desktop | 8 | cross-browser subset |
| WebKit, desktop | 8 | cross-browser subset |
| WebKit, mobile (iPhone 14) | 8 | cross-browser subset |

- Every page in the sitemap loads directly with status 200, one `h1`, a correct canonical URL and a description, with no console errors and no failed requests; titles are unique; every internal link resolves.
- A path without its trailing slash redirects (as GitHub Pages does) and an unknown path returns the 404 page with status 404. The tests run against `scripts/serve-pages.mjs`, which serves `dist/` with those GitHub Pages rules.
- Theme toggle and persistence, mobile menu with Escape, skip link, archive filters and search (with URL state), the hero's angle-of-attack control, and the three Lab demonstrations (the airfoil error against the exact solution stays below 3%; the PINN finishes training; the droplet run conserves mass to round-off and never raises the free energy).
- axe-core with the WCAG 2.0, 2.1 and 2.2 A and AA rules on 16 pages, in both themes and at both viewport sizes: no violations.

Layout and keyboard (`node scripts/layout-check.mjs`, Chromium): no horizontal overflow on any of the 38 pages at 320, 375, 390,
720, 768, 1024, 1440, 1920 and 2560 px wide (720 px is the 1440 px layout at 200% zoom). A Tab walkthrough of seven pages (home,
archive, a research case study, the three Lab pages and the CV) reached 333 focus stops, each with a visible focus indicator. The first
run of this check found horizontal overflow on case-study and Lab pages on phones, caused by grid tracks that grew to their widest
child; that was fixed before the results above. Screenshots taken with reduced motion show the hero's static timelines and no
animation.

## Performance (Lighthouse 13.8.0, lab data)

Served from the local static server; Chromium headless; Lighthouse's default mobile emulation with simulated throttling, and its
desktop preset for one run. These are lab measurements. Real-user field data (INP, percentile Core Web Vitals) does not exist yet
and is not claimed.

| Page | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS |
| --- | --: | --: | --: | --: | --: | --: | --: |
| Home, mobile | 100 | 100 | 100 | 100 | 1.5 s | 40 ms | 0 |
| Home, desktop | 100 | 100 | 100 | 100 | 0.3 s | 0 ms | 0 |
| PI-CRNN case study, mobile | 100 | 100 | 100 | 100 | 1.4 s | 0 ms | 0.021 |
| Project archive, mobile | 100 | 100 | 100 | 100 | 1.4 s | 0 ms | 0 |
| Airfoil Lab, mobile | 99 | 100 | 100 | 100 | 1.1 s | 110 ms | 0 |
| Simurgh360 case study, mobile | 100 | 100 | 100 | 100 | 1.1 s | 0 ms | 0 |

JavaScript: about 5.6 KB gzipped on the home page (hero and header) and about 1 KB on content pages. React loads only on the three Lab
pages, as islands rendered on the client.

## External links

`npm run links` checked 46 external links in the built site: 45 returned success. LinkedIn refuses automated requests (HTTP 999), so
the profile link is listed as not verifiable rather than failed.

## Publication safety

- The two lab studies are summarized at the level of the CV: its wording and numbers with their limits, schematic diagrams drawn for
  the site, and a statement on each page that no manuscript, data, code or figure from the study is published and nothing is peer
  reviewed.
- Client platforms named on the site: Simurgh360, Odaroo and Mahdiran (approved 13 December 2026) and PEXI (my own startup). The
  company behind Simurgh360 and the pharmacist behind Odaroo are not named. The two anonymized client repositories keep their neutral
  titles, and the technical-offer client is not named. Architecture diagrams contain no hosts, endpoints, credentials or data, and no
  screenshots of client systems are shown.
- Figures come only from public repositories and their READMEs. Steel micrographs from the third-party dataset are not reused.
- Not published: the CV PDF, the phone number, the cumulative GPA placeholders, references, patent application numbers, and any
  private repository link.
