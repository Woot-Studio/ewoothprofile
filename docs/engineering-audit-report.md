# Ewooth Studio — Engineering Audit & Hardening Report

## 1. Executive Summary & Baseline

This report documents the comprehensive engineering audit, remediation, automated test suite, security hardening, and deployment reliability improvements completed for **Ewooth Studio — Story v2** (`Woot-Studio/ewoothprofile`) while strictly preserving the existing visual identity, palette, typography, copy, pricing, business contact links, portfolio destinations, and animation concepts.

- **Production baseline (`main`):** `5b05bee1229916d1b8bae1d5cd99b72ea4cbc0e1` (`rebuild: replace the site with Ewooth Story v2`)
- **Superseded PR #1 (`origin/optimization/non-visual`):** `f593cc8bc1f35c3545dd640a48ed6d94af012d3f` — all 4 commits (`964ee04`, `40cc282`, `89b0742`, `f593cc8`) are preserved verbatim as ancestors of `audit/engineering-hardening`.
- **Consolidated replacement PR:** [PR #2](https://github.com/Woot-Studio/ewoothprofile/pull/2) (`audit/engineering-hardening` -> `main`).

---

## 2. Audit Findings & Implemented Fixes

### Critical
1. **Desktop & mobile `prefers-reduced-motion: reduce` failures (`App.tsx`, `Header.tsx`, `Intro.tsx`, `Services.tsx`, `Work.tsx`, `Progress.tsx`, `styles.css`):**
   - Lifted `introDone` state into `App.tsx` (initialized from `skipIntro || prefersReducedMotion()`), eliminating the effect-order race that left `.logo-btn.waiting` permanently invisible under reduced motion.
   - Added complete `@media (prefers-reduced-motion: reduce)` CSS fallbacks: static Hero flow with clickable CTAs and visible tiles, 2x2 Progress grid, interactive Services tabs, and unstacked Work slides with `.screen-off` hidden.
2. **Uncaught `sessionStorage` crash (`Intro.tsx`, `ErrorBoundary.tsx`, `main.tsx`):**
   - Wrapped `sessionStorage.getItem` and `sessionStorage.setItem` in `try/catch` helpers so `SecurityError` and `QuotaExceededError` degrade gracefully without unmounting the page.
   - Wrapped `<App />` in React `<StrictMode>` and `<ErrorBoundary>` with an Indonesian fallback UI and direct WhatsApp/email links.
3. **Hero 35x/frame forced synchronous layout reflows (`Hero.tsx`, `gsap-setup.ts`):**
   - Replaced per-frame interleaved `getBoundingClientRect()` reads + `fontVariationSettings` writes with transform-invariant layout-offset caching, batched reads, `>= 0.2` weight write thresholds, on-demand rAF stopping at rest, `IntersectionObserver` + `visibilitychange` pausing, and edge-triggered `Draggable` enable/disable.
   - Moved `gsap/Draggable` from static bundle registration to lazy desktop-only dynamic `import("gsap/Draggable")` with unmount cancellation and `.catch(() => {})` degradation.
4. **Dual-host production conflict & broken deployment reproducibility (`wrangler.jsonc`, `package.json`, `.github/workflows/deploy.yml`, `.github/workflows/verify.yml`):**
   - Standardized on **Cloudflare Workers Static Assets** as the sole automated production deployment path.
   - Installed pinned `wrangler@^4.176.0` in `devDependencies`, updated `wrangler.jsonc` (`compatibility_date: "2026-12-16"`, `html_handling: "auto-trailing-slash"`, `not_found_handling: "404-page"`), added branded static `public/404.html`, pinned Node `22` via `.nvmrc` + `engines.node`, and removed the automatic `on: push` trigger from `.github/workflows/deploy.yml` (manual `workflow_dispatch` fallback only).

### High
1. **ScrollTrigger ordering regression on viewport resize (`Hero.tsx`, `Devices.tsx`, `Progress.tsx`, `Support.tsx`, `Services.tsx`, `Pricing.tsx`, `Work.tsx`, `Contact.tsx`):**
   - Added `ScrollTrigger.sort()` before `ScrollTrigger.refresh()` in `Hero.tsx` `onResize` and assigned explicit descending `refreshPriority` (`7..0`) in DOM order across all 8 scenes so width changes and breakpoint transitions never shift downstream pin spacers or anchor jumps.
2. **Header 1st-click open/close bug, hover-vs-click race, & collapsed `aria-hidden` focus trap (`Header.tsx`, `styles.css`):**
   - Unified left/right navigation into a single `<nav id="site-nav" aria-label="Navigasi utama">` landmark with DOM order matching visual tab order (`[LogoButton, LeftLinks, RightLinks]`), applied `inert={!open}` + `aria-hidden={!open}` on collapsed wings, removed `onFocus` auto-open, replaced the timed 350ms hover guard with deterministic pointer refs (`openRef`, `openedByHover`, `suppressHoverUntilLeave`), restored focus to `.logo-btn` on `Escape`, locked scroll & set background `inert` on mobile scrim, and fixed upward anchor scrolling into GSAP-pinned sections.
3. **Services desktop non-interactive tabs & inaccessible Redesign slider (`Services.tsx`, `styles.css`):**
   - Managed `active` and `split` in React state across desktop, mobile, and reduced-motion; implemented valid `tablist` / `tab` / `tabpanel` markup with Arrow/Home/End keyboard navigation and synced `aria-selected`; made `.handle` an accessible `role="slider"` supporting keyboard and pointer capture across all viewports.
4. **Development/preview server network exposure & missing HTTP security headers (`vite.config.ts`, `package.json`, `public/_headers`):**
   - Bound Vite `dev` and `preview` servers to `127.0.0.1:4317`, removed `allowedHosts: true` (supporting optional explicit `VITE_ALLOWED_HOSTS` allowlist and `VITE_BASE`), and added `public/_headers` with strict CSP, security headers, and static asset caching.

### Medium & Low
- **Full-page `inert` during active Intro (`App.tsx`, `Header.tsx`, `Contact.tsx`):** Applied `inert={!introDone}` across `a.skip`, `<header>`, `<main>`, and `<footer>`, clearing cleanly once Intro completes.
- **GitHub Actions hardening (`.github/workflows/verify.yml`, `.github/workflows/deploy.yml`):** Least-privilege `permissions`, `persist-credentials: false`, explicit `timeout-minutes`, and all 5 actions upgraded to Node 24-native releases pinned to immutable 40-char commit SHAs.
- **Responsive, visual, & asset cleanup (`Devices.tsx`, `Progress.tsx`, `Support.tsx`, `Work.tsx`, `Pricing.tsx`, `Logo.tsx`, `styles.css`, `public/`):** Fixed mobile Progress Panel 4 reachability (`Math.floor(progress * 4)`), replaced infinite offscreen `Devices` loop with finite `<5s` showcase, fixed `.browser-chrome .dots` vs `.typing-dots` collision and `.banner-new` line typo, fixed inline `.logo` sizing in Intro/Contact, resolved tablet/mobile tile/button/crop clipping across `320px`–`1920px`, replaced `dangerouslySetInnerHTML` in `Logo.tsx` with memoized JSX SVG (0 duplicate IDs), standardized `rel="noopener noreferrer"` + sr-only new-tab hints, removed 4 unused `public/porto/*` files, added WebP `<picture>` sources for portfolio images, added `.env*` / `.dev.vars*` / `.wrangler/` to `.gitignore`, and enabled `noUnusedLocals` / `noUnusedParameters` / `noFallthroughCasesInSwitch` in `tsconfig.json`.

---

## 3. Measured Performance Before vs. After

| Metric | Baseline (`main` `5b05bee`) | Hardened (`audit/engineering-hardening`) | Delta |
| --- | --- | --- | --- |
| Main JS (`dist/assets/index-*.js`) | 458.06 kB (158.03 kB gzip) | 412.57 kB (137.35 kB gzip) | **-45.49 kB raw / -20.68 kB gzip (-13.1%)** |
| `Draggable` chunk | Bundled statically in main JS | 35.04 kB (13.48 kB gzip) async desktop-only | Eliminated from mobile & reduced-motion |
| Logo SVG (`src/assets/ewooth-logo.svg`) | 41,703 B (16,278 B gzip) | 17,993 B (5,340 B gzip) | **-56.9% raw / -67.2% gzip** |
| Delivered portfolio images (`public/work/`) | 421,419 B (JPG only) | 277,000 B (WebP with JPG fallback) | **-144,419 B (-34.3%)** |
| Unused legacy `public/porto/*` | 297,810 B (4 files) | 0 B (deleted) | **-297.8 kB** |
| Desktop Hero idle rAF / reflows | 35 forced reflows/frame continuously | 0 idle mutations; pauses offscreen/hidden | Eliminated continuous CPU drain |

---

## 4. WCAG 2.2 AA Accessibility & Live CSP Verification

- **Automated axe-core (`@axe-core/playwright`, WCAG 2.0/2.1/2.2 A & AA):** **0 violations** across desktop (menu closed & open), mobile (menu closed & open), `prefers-reduced-motion: reduce` (desktop & mobile), and `/404.html`.
- **Contrast verification:**
  - `.device-width`: `#0468ad` on `#f1f5f7` (`5.33:1`)
  - `.popular .btn-plan` & `:hover`: `#0468ad` on `#ffffff` (`5.85:1`) / `#f1f5f7` (`5.33:1`)
  - `.msg-reply .bubble time`: `#ffffff` on `#0576c4` (`4.78:1`)
  - Scrolled Hero `<h1>`: `#6c7e8f` on `#f1f5f7` (`3.81:1` large text)
  - `--ghost-border`: `#778ea1` (`3.10:1` on `#f1f5f7` / `3.40:1` on `#ffffff`, WCAG 1.4.11 non-text UI contrast)
- **Live `public/_headers` CSP verification:** Verified in headless Chromium by injecting the exact `Content-Security-Policy` header from `public/_headers` (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`) across Intro, pointer interactions, lazy `Draggable`, full 10-section scroll, Services tabs/slider, Header menu, reduced motion, and `/404.html`: **0 `securitypolicyviolation` events**, **0 console errors**, **0 page errors**, **0 failed requests**.

---

## 5. Independent Review & Automated Testing

- **Independent code review verdict:** **`APPROVE`** (following resolution of all review findings: ScrollTrigger resize ordering + `refreshPriority`, full-page Intro `inert`, lazy `Draggable` `.catch()`, `wrangler.jsonc` `compatibility_date: "2026-12-16"`, `--ghost-border` contrast, `.crop` CSS cleanup, deterministic Header hover/click pointer state, and automated regression tests).
- **Automated suite (`tests/`):** 5 specs (`navigation.spec.ts`, `business-invariants.spec.ts`, `responsive.spec.ts`, `runtime-resilience.spec.ts`, `a11y.spec.ts`):
  - **43/43 Playwright + axe-core + live CSP tests passing** across Chromium `desktop` (`1280x800`) and `mobile` (`390x844`), plus **40/40** (`--repeat-each=5`) zero-flake stress pass on `tests/navigation.spec.ts`.
  - `npm ci`, `npm run typecheck`, `npm run build`, `npm run deploy:check` (`wrangler deploy --dry-run`), `npm audit` (0 vulnerabilities across 153 audited packages), and `git diff --check` all pass.
- **Cross-browser follow-up:** Local and CI suites execute on Chromium (`desktop` + `mobile`). Safari/WebKit and Firefox testing (specifically verifying `display: contents` on `role="tablist"` in VoiceOver/Safari) is recommended as a non-blocking cross-browser follow-up.

---

## 6. Deployment Architecture, Rollback & Recovery

### Automated Production Path
- **Provider:** Cloudflare Workers Static Assets (`wrangler.jsonc`, `assets.directory: "./dist"`).
- **Headers & 404:** `public/_headers` -> `dist/_headers`; `public/404.html` -> `dist/404.html` (`not_found_handling: "404-page"`).
- **CI Verification:** `.github/workflows/verify.yml` runs on PRs to `main` (`npm ci`, `npm run build`, `npx wrangler deploy --dry-run`, `npm audit --audit-level=high`, static asset checks, and Playwright + axe-core E2E checks).
- **Manual Fallback:** `.github/workflows/deploy.yml` runs strictly on manual `workflow_dispatch` with configurable `base_path` (`VITE_BASE`).

### Rollback & Recovery Procedures
1. **Instant Cloudflare Workers Rollback (via Wrangler):**
   ```bash
   npx wrangler deployments list
   npx wrangler rollback
   ```
   (Select the last known-good version ID to immediately restore edge traffic without rebuilding.)
2. **Git Revert Deploy:** Revert the offending commit on `main` (`git revert <sha>`) and push to trigger a clean Workers rebuild, or deploy a known-good checkout manually via `npm ci && npm run deploy` after authenticating with `npx wrangler login`.
3. **Manual GitHub Pages Fallback:** Trigger **Actions -> Deploy (Manual GitHub Pages Fallback) -> Run workflow** with `base_path: /ewoothprofile/` (or `/` with a custom domain).

---

## 7. External Operational Blockers (Outside Repository)

1. **Custom Domain `ewoot.my.id` / `www.ewoot.my.id` Registrar `clientHold`:**
   - Authoritative PANDI RDAP confirms `EWOOT.MY.ID` is registered through `2027-11-08T23:59:59Z` and delegated to `elijah.ns.cloudflare.com` and `lola.ns.cloudflare.com` (`secureDNS.delegationSigned: false`).
   - Direct authoritative TCP DNS queries to `elijah.ns.cloudflare.com` and direct HTTPS requests to Cloudflare edge (`104.21.67.230`) confirm Cloudflare DNS, TLS, and Workers static hosting are active and serving HTTP 200 for both `ewoot.my.id` and `www.ewoot.my.id`.
   - Public recursive resolvers return `NXDOMAIN` solely because the registrar (**PT Registrasi Neva Angkasa**, `admin@rna.id`, PANDI Registrar ID `1`) placed EPP status **`client hold`** on `2026-12-08T19:00:52Z` (30 days post-registration — typical registrant email/KYC verification hold).
   - **Action required (domain owner):** Complete registrar verification / clear `clientHold` in the registrar portal or with `admin@rna.id`. Public DNS will automatically resume once `clientHold` is lifted.
2. **Cloudflare `Workers Builds: ewoothprofile` Dashboard Build Failures:**
   - `Workers Builds: ewoothprofile` (Cloudflare account `28f2e8fdd784e830a45f67aea76b013d`) failed on `main` (`5b05bee`), PR #1 (`f593cc8`), and PR #2 (`c7ffa94`), even though `npm ci`, `npm run build`, and `npx wrangler deploy --dry-run` all pass cleanly on Linux Node 22 in GitHub Actions.
   - **Action required (Cloudflare account owner):** Inspect the Workers Builds dashboard log for service `ewoothprofile`, verify the configured Build Command (`npm run build`), Deploy Command (`npx wrangler deploy` for production / `npx wrangler versions upload` for previews), Node version (`22`), and root directory (`/`).
3. **Legacy GitHub Pages Cleanup:**
   - GitHub Pages on `Woot-Studio/ewoothprofile` remains configured in `legacy` mode (`main` `/`), serving stale unbuilt v1 HTML at `https://woot-studio.github.io/ewoothprofile/`. Disable legacy GitHub Pages in repository settings (or via GitHub Pages API) once Cloudflare Workers automated deployment on `main` is confirmed green.
