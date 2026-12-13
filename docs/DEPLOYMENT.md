# Deployment

The site is a GitHub Pages user site, served from the domain root at https://iamrezabarzegar.github.io. There is no custom domain:
`iamrezabarzegar.com` is not registered (checked 13 December 2026), so no `CNAME` file is included.

## Turning on the workflow (one time)

The redesign was prepared on the branch `redesign/computational-portfolio`. Its build and deploy workflow is staged at
`deploy/github-pages.yml`, because the access used to prepare the branch could not write files under `.github/workflows/`.

1. On GitHub, open the repository, switch to the `redesign/computational-portfolio` branch and choose
   **Add file > Create new file**. Name it `.github/workflows/deploy.yml`, paste the contents of `deploy/github-pages.yml`, and commit
   it to that branch. The pull request now runs the full check suite.
2. Go to **Settings > Pages > Build and deployment** and change **Source** from "Deploy from a branch" to **GitHub Actions**. The
   current site stays online until the next deployment replaces it.
3. When the checks on the pull request pass, merge it. The push to `main` builds, tests and deploys the site.
4. Open https://iamrezabarzegar.github.io and confirm the new home page loads; then try a deep link such as
   https://iamrezabarzegar.github.io/research/pi-crnn-droplet-collision/.

Do step 2 before step 3. If the branch is merged while Pages still deploys from the branch root, the root holds source files instead
of a built site and visitors would see a 404 until step 2 is done.

## Rolling back

Revert the merge commit on `main`; the workflow deploys the previous state. The previous single-page site is the first commit of the
repository and can be restored the same way.

## What the workflow does

`npm ci`, a dependency audit at high severity, content validation, type checks, lint, unit tests, the production build and the
browser tests on Chromium, Firefox and WebKit. Only a push to `main` uploads `dist/` and deploys it; pull requests only run the checks.
The workflow has read-only repository permissions; only the deploy job may write to Pages.
