# Ewooth Studio — Story v2

Scroll story for [Ewooth Studio](https://ewoot.my.id/), a web studio for UMKM. This is a fresh build from the Story v2 frames, not a port of the old site.

Desktop scenes pin and scrub with GSAP ScrollTrigger. Below 768px the same story adapts for mobile, and `prefers-reduced-motion: reduce` switches to static accessible layouts. If JavaScript does not run, the copy, prices, and links stay in the page.

## Requirements

- Node.js `>= 22.0.0` (pinned to `22` in `.nvmrc`)
- npm (install with `npm ci` for reproducible lockfile builds)

## Local Development

```bash
npm ci
npm run dev
```

Open `http://127.0.0.1:4317`.

Both `dev` and `preview` bind to loopback (`127.0.0.1:4317`) by default with Vite's host verification enabled. Optional environment variables:

- `VITE_ALLOWED_HOSTS` — comma-separated extra hostnames allowed when tunneling/previewing remotely (unset by default).
- `VITE_BASE` — Vite `base` public path (defaults to `/`; e.g., `/ewoothprofile/` for subpath hosting).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start local Vite dev server on `http://127.0.0.1:4317` |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run build` | Type check and build production bundle to `dist/` |
| `npm run preview` | Serve production `dist/` locally on `http://127.0.0.1:4317` |
| `npm run test:e2e` | Run Playwright E2E, responsive, runtime, and axe-core tests |
| `npm test` | Run `typecheck`, `build`, and `test:e2e` |
| `npm run deploy:check` | Build and validate Cloudflare Workers config (`wrangler deploy --dry-run`) |
| `npm run deploy` | Build and deploy static assets with pinned Wrangler (`wrangler deploy`) |

## Testing

Automated browser checks use **Playwright** and **`@axe-core/playwright`** (WCAG 2.0/2.1/2.2 A & AA) against the built production preview (`http://127.0.0.1:4318`):

```bash
npx playwright install chromium
npm test
```

Test suites under `tests/` cover navigation (`navigation.spec.ts`), business/CTA invariants (`business-invariants.spec.ts`), 11-viewport responsiveness (`responsive.spec.ts`), runtime & reduced-motion resilience (`runtime-resilience.spec.ts`), and automated accessibility (`a11y.spec.ts`).

## Deployment & CI

- **Production host (single source of truth):** **Cloudflare Workers Static Assets**, configured in `wrangler.jsonc` (`assets.directory: "./dist"`, `html_handling: "auto-trailing-slash"`, `not_found_handling: "404-page"`), serving `https://ewoothprofile.r-pinontoan19.workers.dev/` and custom domains `ewoot.my.id` / `www.ewoot.my.id`.
  - Security headers (strict CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`) and cache rules live in `public/_headers` (copied to `dist/_headers`).
  - Custom static 404 page lives in `public/404.html` (copied to `dist/404.html`).
  - Validate locally without deploying via `npm run deploy:check`.
- **Pull request verification:** `.github/workflows/verify.yml` runs `npm ci`, `npm run build`, `npx wrangler deploy --dry-run`, `npm audit --audit-level=high`, static asset checks, and `49/49` Playwright + axe-core tests.
- **GitHub Pages fallback:** Legacy GitHub Pages has been disabled on the repository; `.github/workflows/deploy.yml` has its automatic `push` trigger disabled and remains available strictly via manual `workflow_dispatch` with a configurable `base_path` (`VITE_BASE`).

## Rollback & Recovery

- **Instant Workers rollback:** Authenticate with `npx wrangler login` (or a scoped Cloudflare API token), inspect recent versions with `npx wrangler deployments list`, and roll back immediately with `npx wrangler rollback` (prior verified known-good version: `afc0fccf-1c50-4051-8877-55afe09d692b`).
- **Git revert:** Revert the offending commit on `main` (`git revert <sha>`) and run `npm ci && npm run deploy` from a known-good checkout.
- **Full audit & operational recovery guide:** See [docs/engineering-audit-report.md](docs/engineering-audit-report.md).
