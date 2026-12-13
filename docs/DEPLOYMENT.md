# Deployment

GitHub Actions publishes the static build to [GitHub Pages](https://iamrezabarzegar.github.io/). The Pages source is GitHub Actions. The site uses the repository’s domain root and has no separate deployment branch.

The [active workflow](../.github/workflows/deploy.yml) runs the production dependency audit, content validation, Astro checks, lint, Vitest, the static build, and the Playwright browser suite. A run for `main` uploads `dist/` and deploys after verification succeeds. Pull requests run verification.

After deployment, check the home page and representative deep links such as the [SpectraNet case study](https://iamrezabarzegar.github.io/research/spectranet/) and the [heat diffusion instrument](https://iamrezabarzegar.github.io/lab/heat/). Verify the sitemap alongside the intentional 404s.

A normal Git revert restores the preceding tree. Before reverting content changes, check the candidate tree against the current publication requirements.
