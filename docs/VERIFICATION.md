# Verification

## Scientific checks

- The Joukowski flow uses an inviscid, incompressible potential-flow solution. Tests check zero circulation at zero lift, finite trailing-edge speed, the no-penetration condition, and the far-field limit. The speed and pressure views use the same normalized velocity and Bernoulli pressure. The colorbars specify their saturation points.
- The Hess–Smith panel method is checked against the exact Joukowski lift at three panel resolutions. NACA zero-lift angles and lift slopes are compared with thin-airfoil predictions. The Lab switches to absolute coefficient error near zero lift.
- Heat diffusion evaluates two exact modes on a 1 m square with a fixed reference temperature at the walls. Tests check all four boundary values, both analytical half-lives, the zero-diffusivity limit and the heat equation via centered finite differences. The field uses a fixed −20 K to +20 K range. Playback affects display time only.
- The educational phase-field solver is checked against an independent NumPy run. The tests verify conservation of mass, nonincreasing free energy and the reference neck width.
- PINN gradient checks use finite differences. Training error is compared with the analytical ODE solution, and a separate residual-to-error example is checked against fourth-order Runge–Kutta.

## Performance

Lighthouse 13.8.0 on Windows with Chrome headless, comparing the local GitHub Pages-style static server before and after the visual refresh. Mobile rows use Lighthouse’s default simulated throttling. The desktop row uses its desktop preset. Reduced motion was enabled for both revisions. These are individual lab runs.

| Page | Performance before → after | LCP before → after | CLS before → after |
| --- | ---: | ---: | ---: |
| Home, mobile | 100 → 100 | 1.4 s → 1.4 s | 0 → 0 |
| Home, desktop | 100 → 100 | 0.3 s → 0.3 s | 0 → 0 |
| SpectraNet, mobile | 100 → 100 | 1.2 s → 1.2 s | 0 → 0 |
| Project archive, mobile | 99 → 98 | 1.2 s → 1.2 s | 0 → 0 |
| Airfoil Lab, mobile | 100 → 100 | 1.1 s → 1.2 s | 0 → 0 |

The new heat instrument scored 100 for performance on mobile, with 1.5 s LCP and zero CLS after reserving the controls’ space during initialization. All six pages scored 100 for accessibility, best practices and SEO in these audits. The archive uses lazy thumbnails, and the scientific simulations retain work limits and background workers where appropriate. Frame rate varies by device. Field Core Web Vitals require real-user measurements.

## Browser coverage

The automation loads every route listed in the sitemap, checks metadata and internal navigation, exercises search and filters, verifies intentional 404s, and operates the figure probe, plot data inspector and Lab controls. Axe checks cover both themes on desktop and mobile. The layout and keyboard script checks nine widths from 320 to 2560 CSS pixels and visible focus across representative pages.

The external link check reported 44 successful responses. LinkedIn returned HTTP 999 to the automated client.

## Publication

Only verified public projects and independent educational examples are included in the current build. Check source, generated pages, sitemap and assets when changing publication scope. Retired paths stay out of site navigation and indexes and are covered by explicit 404 tests. See [content maintenance](MAINTAINING.md) for asset and content guidance.
