# Ewooth Studio — Engineering Audit & Hardening Report

## 1. Executive Summary & Baseline

This report documents the comprehensive engineering audit, remediation, automated test suite, security hardening, and deployment reliability improvements completed for **Ewooth Studio — Story v2** (`Woot-Studio/ewoothprofile`) while strictly preserving the existing visual identity, palette, typography, copy, pricing, business contact links, portfolio destinations, and animation concepts.

- **Production baseline (`main` pre-audit):** `5b05bee1229916d1b8bae1d5cd99b72ea4cbc0e1` (`rebuild: replace the site with Ewooth Story v2`)
- **Superseded [PR #1](https://github.com/Woot-Studio/ewoothprofile/pull/1) (`optimization/non-visual`):** `f593cc8bc1f35c3545dd640a48ed6d94af012d3f` — all 4 commits (`964ee04`, `40cc282`, `89b0742`, `f593cc8`) are preserved verbatim in `main` history (closed as superseded; obsolete branch deleted post-merge).
- **Merged [PR #2](https://github.com/Woot-Studio/ewoothprofile/pull/2) (`audit/engineering-hardening` -> `main`):** Merge commit `7a141f33495f7bd679c66c0a923e4f34e250f227` (`7a141f3`, full history preserved; obsolete branch deleted post-merge).
- **Live Production Release & QA Verdict:** Deployed from merged `main` (`7a141f3`) to **Cloudflare Workers** (`https://ewoothprofile.r-pinontoan19.workers.dev/`, Deployment `d61f758c-397b-4034-ad84-faf8515d813e`, Version `4f536143-39e5-4425-8e05-4c76551a42e5`; Custom Domains `ewoot.my.id` & `www.ewoot.my.id` edge-verified) — Independent Live Production QA Verdict: **`APPROVE_PRODUCTION`**.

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
2. **Header 1st-click open/close bug, hover-vs-click race, collapsed `aria-hidden` focus trap, & scroll UX (`Header.tsx`, `styles.css`, `1efbb2b`, `a8902fd`, `184787d`):**
   - Unified left/right navigation into a single `<nav id="site-nav" aria-label="Navigasi utama">` landmark aligned with page section flow (`Beranda -> Layanan -> Harga | Logo | Portofolio -> Kontak -> Mulai`), locked `.logo-btn` dead-center (`0.00 px` offset closed and open), applied `inert={!open}` + `aria-hidden={!open}` on collapsed wings, removed `onFocus` auto-open, replaced the timed 350ms hover guard with deterministic pointer refs (`openRef`, `openedByHover`, `suppressHoverUntilLeave`), restored focus to `.logo-btn` on `Escape`, locked scroll & set background `inert` on mobile scrim, capped mobile `.header.solid::before` backdrop height to `84 px`, added monotonic rAF scroll-synced active/solid states, and refined Desktop Option 1 Smart Scroll-Up Headroom (`140 px` upward scroll reveal threshold + `2.6 s` idle auto-close) while preserving upward anchor scrolling into GSAP-pinned sections.
3. **Services desktop non-interactive tabs & inaccessible Redesign slider (`Services.tsx`, `styles.css`):**
   - Managed `active` and `split` in React state across desktop, mobile, and reduced-motion; implemented valid `tablist` / `tab` / `tabpanel` markup with Arrow/Home/End keyboard navigation and synced `aria-selected`; made `.handle` an accessible `role="slider"` supporting keyboard and pointer capture across all viewports.
4. **Development/preview server network exposure, missing HTTP security headers, & subpath fallback asset resolution (`vite.config.ts`, `package.json`, `public/_headers`, `index.html`, `src/constants.ts`, `src/scenes/{Progress,Work,Support}.tsx`, `83f3375`):**
   - Bound Vite `dev` and `preview` servers to `127.0.0.1:4317`, removed `allowedHosts: true` (supporting optional explicit `VITE_ALLOWED_HOSTS` allowlist and `VITE_BASE`), and added `public/_headers` with strict CSP, security headers, and static asset caching.
   - Resolved all runtime, HTML, and inlined-CSS asset URLs through `import.meta.env.BASE_URL` (`assetUrl()` in `src/constants.ts`, `%BASE_URL%` in `index.html`, and `rewriteCssRootUrls()` inside `vite.config.ts`'s `inlineStylesPlugin`), ensuring manual `VITE_BASE=/ewoothprofile/` fallback deploys have zero 404s while default `VITE_BASE="/"` builds remain byte-for-byte identical.

### Medium & Low
- **Full-page `inert` during active Intro (`App.tsx`, `Header.tsx`, `Contact.tsx`):** Applied `inert={!introDone}` across `a.skip`, `<header>`, `<main>`, and `<footer>`, clearing cleanly once Intro completes.
- **GitHub Actions hardening (`.github/workflows/verify.yml`, `.github/workflows/deploy.yml`):** Least-privilege `permissions`, `persist-credentials: false`, explicit `timeout-minutes`, and all 5 actions upgraded to Node 24-native releases pinned to immutable 40-char commit SHAs.
- **Responsive, visual, & asset cleanup (`Devices.tsx`, `Progress.tsx`, `Support.tsx`, `Work.tsx`, `Pricing.tsx`, `Logo.tsx`, `styles.css`, `public/`):** Fixed mobile Progress Panel 4 reachability (`Math.floor(progress * 4)`), replaced infinite offscreen `Devices` loop with finite `<5s` showcase, fixed `.browser-chrome .dots` vs `.typing-dots` collision and `.banner-new` line typo, fixed inline `.logo` sizing in Intro/Contact, resolved tablet/mobile tile/button/crop clipping across `320px`–`1920px`, replaced `dangerouslySetInnerHTML` in `Logo.tsx` with memoized JSX SVG (0 duplicate IDs), standardized `rel="noopener noreferrer"` + sr-only new-tab hints, removed 4 unused `public/porto/*` files, added WebP `<picture>` sources for portfolio images, added `.env*` / `.dev.vars*` / `.wrangler/` to `.gitignore`, and enabled `noUnusedLocals` / `noUnusedParameters` / `noFallthroughCasesInSwitch` in `tsconfig.json`.

---

## 3. Measured Performance Before vs. After

### Bundle & Asset Optimizations

| Metric | Baseline (`main` `5b05bee`) | Hardened (`audit/engineering-hardening`) | Delta |
| --- | --- | --- | --- |
| Entry JS (`dist/assets/index-*.js`) | 458.06 kB (158.03 kB gzip) | **293.47 kB (90.15 kB gzip)** | **-164.59 kB raw / -67.88 kB gzip (-43.0% vs `main`, -43.3% vs PR #1)** |
| Render-blocking external CSS | 30.44 kB (`6.96 kB` gzip) external `<link>` | **0 external `.css`** (`dist/index.html` `41.52 kB` / `10.01 kB` gzip with inlined `<style>`) | **0 render-blocking CSS requests** |
| Async motion chunks (`gsap`, `ScrollTrigger`, `heroMotion`, `Draggable`) | Bundled statically in main JS | `gsap` `28.10 kB` gz, `ScrollTrigger` `18.29 kB` gz, `heroMotion` `4.15 kB` gz, `Draggable` `13.48 kB` gz | **0 B loaded on Mobile boot**; Desktop loads after Intro; `Draggable` on first real pointer move/down |
| Logo SVG (`src/assets/ewooth-logo.svg`) | 41,703 B (16,278 B gzip) | 17,993 B (5,340 B gzip) | **-56.9% raw / -67.2% gzip** |
| Delivered portfolio images (`public/work/`) | 421,419 B (1440w JPG only) | `800w` WebP (`112,714 B` total across 3 shots) + `1440w` WebP (`277,000 B`) + JPG fallbacks | **-73.3% on Mobile (`800w`) / -34.3% on high-DPI (`1440w`)** |
| Support chat avatar (`public/favicon-32.png`) | 4,962 B (`64x74`) | 1,995 B (`32x37`) | **-59.8%** (`image-delivery-insight` 100 on Desktop) |
| Unused legacy `public/porto/*` | 297,810 B (4 files) | 0 B (deleted) | **-297.8 kB** |
| Desktop Hero idle rAF / reflows | 35 forced reflows/frame continuously | 0 idle mutations; pauses during scrub (`p >= 0.04`), offscreen, & hidden | Eliminated continuous CPU drain |

### Zero-Synchronous-GSAP & Zero-Lag Architecture (`vite.config.ts`, `gsap-loader.ts`, `scheduleScene.ts`, `Intro.tsx`, `Hero.tsx`, `heroMotion.ts`, `styles.css`)

- **Build-only CSS inlining (`vite.config.ts`):** Zero-dependency `inlineStylesPlugin` (`apply: "build"`, `enforce: "post"`) inlines minified CSS into `<style>` in `dist/index.html` (`10.01 kB` gzip, inside the 14 KB initial TCP window), rewrites root-relative CSS `url(...)` paths when `VITE_BASE !== "/"`, and removes the external `.css` file, eliminating all render-blocking CSS requests with 0 CSP violations.
- **Decoupled async GSAP + chunked scene scheduler (`gsap-loader.ts`, `scheduleScene.ts`, `heroMotion.ts`):** Removed all static `gsap` and `ScrollTrigger` imports from `main.tsx`, `App.tsx`, `Header.tsx`, `Intro.tsx`, and all 8 scenes; extracted Hero's imperative controller into async `src/scenes/heroMotion.ts`. Desktop waits for `notifyIntroDone()` before draining scenes `0..7` one per macrotask slice; Mobile (`<768px`, `!shot`) defers `loadGsap()` completely until the first real user interaction (`scroll`, `touchstart`, `pointerdown`, `wheel`, `keydown`, width-change `resize`, `triggerGsapNow()`, or URL hash), yielding **0 B** of motion JS on Mobile boot.
- **Zero post-mount forced reflow (`scheduleScene.ts`, `Intro.tsx`):** Cached viewport width at module load (`getViewportWidth()`) before `createRoot().render()` mutates DOM and avoided post-mount `window.scrollY` reads, dropping Mobile `forced-reflow-insight` to **`0 ms` (`score 1.0`)**.
- **Pure-CSS & WAAPI `<Intro />` (`Intro.tsx`, `styles.css`):** Replaced GSAP + software `clip-path: circle(...)` curtain with pure-CSS `@keyframes intro-tag-swing`, integer-throttled rAF counter, GPU-composited WAAPI `Element.animate` logo morph + `opacity: 0` fade, and `fill: "backwards"` Hero headline reveal.
- **GPU-composited Hero scrub, lazy `splitChars`, & deferred `Draggable` (`heroMotion.ts`, `styles.css`):** Animated tile scrub via GPU-composited `x`/`y` (`force3D: true`), paused `.ch` variable-font writes during scroll (`p >= 0.04`) with `text-rendering: optimizeSpeed`, deferred `splitChars(h1)` to first desktop `pointermove`, and deferred `gsap/Draggable` strictly to real `"pointermove"`/`"pointerdown"` (excluding synthetic `"pointerenter"` at `(0, 0)`).

### Real Lighthouse 13.9.1 Progression — Baseline (`10ce8a5`) to Pass 5 Final

| Profile | Perf (Baseline -> Final) | A11y / BP / SEO | FCP | LCP | TBT | CLS | Speed Index | Forced Reflow | Render Block | Image Delivery |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Desktop `/` Run 1** | `69` -> **`100` (+31)** | `100 / 100 / 100` | `176 ms` | **`176 ms`** (`-83%`) | **`32 ms`** (`-95%`) | **`0`** | `1124 ms` | `23 / 36 ms` | **`0`** | **`100` (0 B)** |
| **Desktop `/` Run 2** | `69` -> **`100` (+31)** | `100 / 100 / 100` | `176 ms` | **`176 ms`** (`-83%`) | **`28 ms`** (`-96%`) | **`0`** | **`948 ms`** | `101 / 183 ms` | **`0`** | **`100` (0 B)** |
| **Desktop `/?nointro`** | `72` -> **`100` (+28)** | `100 / 100 / 100` | `175 ms` | `698 ms` | **`31 ms`** (`-95%`) | **`0`** | **`565 ms`** | `24 / 36 ms` | **`0`** | **`100` (0 B)** |
| **Mobile `/` Run 1** | `64` -> **`96` (+32)** | `100 / 100 / 100` | `1364 ms` | **`1364 ms`** (`-53%`) | **`206 ms`** (`-88%`) | **`0`** | `2598 ms` | **`0 ms` (`1.0`)** | **`0`** | **`100` (0 B)** |
| **Mobile `/` Run 2** | `64` -> **`99` (+35)** | `100 / 100 / 100` | `1330 ms` | **`1330 ms`** (`-54%`) | **`116 ms`** (`-93%`) | **`0`** | **`2197 ms`** | **`0 ms` (`1.0`)** | **`0`** | **`100` (0 B)** |
| **Mobile `/?nointro`** | `80` -> **`95`* (+15)** | `100 / 100 / 100` | **`680 ms`** | **`680 ms`** (`-75%`) | `250 ms`* | **`0`** | **`1129 ms`** | **`0 ms` (`1.0`)** | **`0`** | **`100` (0 B)** |

*\*Mobile Pass 5 confirmed `ewooth-800.webp` (`50.9 kB`) selected on Mobile, `favicon-32.png` (`2.3 kB`) on Desktop, and **0 bytes** of `gsap`/`ScrollTrigger`/`heroMotion`/`Draggable` fetched on Mobile boot. On Mobile `/?nointro`, halving FCP/LCP (`680 ms`) placed the single `244 ms` React initial mount inside the FCP->TTI TBT window while cutting total MainThread work `-62%` (`3552 -> 1335 ms`).*

### CDP Opening Lag, Long Tasks & Scroll FPS — Before vs. After

| Scenario | First Paint / FCP | Init Max Long Task | Total TBT (approx.) | Intro FPS / Max Frame | Hero Hover+Scrub FPS / p95 / Long Tasks | Full-Page Scroll FPS / p95 / Long Tasks |
| --- | --- | --- | --- | --- | --- | --- |
| **Desktop `1440x900` (1x CPU)** | `1424 -> 628 ms` (**-56%**) | `387 -> 308 ms` | `425 -> 313 ms` | `49.1 -> 46.4 FPS` (`max 571.3 -> 66.6 ms`, **-88%**) | `45.6 -> 46.7 FPS` (`p95 49.9 -> 33.4 ms`, LTs `4 -> 1 [51 ms]`) | `59.9 -> 57.2 FPS` (`p95 16.7 ms`, `0` LTs) |
| **Mobile `390x844` (1x CPU)** | `888 -> 500 ms` | `472 -> 205 ms` (**-57%**) | `516 -> 195 ms` (**-62%**) | `59.3 -> 60.7 FPS` (`0` frames >33 ms, `max 16.8 ms`) | `60.6 -> 60.7 FPS` (`0` >33 ms, `0` LTs) | `60.2 -> 60.3 FPS` (`0` >33 ms, `0` LTs) |
| **Mobile `390x844` (4x CPU)** | `1428 -> 1028 ms` | `956 -> 386 ms` (**-60%**) | `1111 -> 734 ms` (**-34%**) | `58.5 -> 50.5 FPS` (`max 100 ms`, `1` >50 ms) | `59.0 -> 60.6 FPS` (`0` >33 ms, `0` LTs) | `59.9 -> 59.6 FPS` (`p95 16.8 ms`, `0` >50 ms, `0` LTs) |

### Deep 11-Viewport Responsiveness, Overflow & Clipping Verification (`320px`–`1920px`)

Verified across all 11 target viewports (`320x568`, `360x740`, `375x667`, `390x844`, `430x932`, `768x1024`, `820x1180`, `1024x768`, `1280x800`, `1440x900`, `1920x1080`) covering menu-open state, 13 full-document scroll steps, and every section (`#beranda` through `#kontak` + `<footer>`):

- **Horizontal overflow (`documentElement.scrollWidth` & `body.scrollWidth`):** **`0 px` across all 11/11 viewports**.
- **Unintended horizontal element bleed:** **`0` elements across all 11/11 viewports**.
- **Text / mockup clipping:** **`0` clips across all 11/11 viewports** (eliminated the `5–9 px` `.art-mini` vertical clip at `320x568` during mobile Hero scrub via tighter `@media (max-width: 359px)` spacing).

### Hover, Pointer & Touch Interaction Verification (12/12 Fixes Verified Live)

Live Chromium hover and post-Pass-5 interaction verification resolved 2 critical desktop bugs, 2 high mobile regressions, and 8 medium/low hover & touch-target gaps (`src/scheduleScene.ts`, `src/scrollNav.ts`, `src/components/Header.tsx`, `src/scenes/Hero.tsx`, `src/scenes/heroMotion.ts`, `src/scenes/Pricing.tsx`, `src/scenes/Contact.tsx`, `src/styles.css`):

- **Hero CTA hit-testing (`768px`–`1920px`):** Added `.copy { z-index: 4; }`, `.browser { pointer-events: none; }`, and `.browser .tile { pointer-events: auto; }` so empty `.browser-grid` space never intercepts hovers/clicks over `Konsultasi Gratis` or `Lihat Portofolio` (5/5 horizontal hit-test samples clear on both CTAs across all 6 desktop/tablet widths).
- **Hero floating `.tile` hover & drag clipping:** Changed `.tile { overflow: visible; }` with `overflow: hidden` on `.art`, settled repulsion smoothly (`dx: 0, dy: 0`) while hovering or dragging a tile (`hoveredIndex` / `draggingIndex`), and added hover elevation on `.tile-drag:hover .art` (`140px` drags 100% unclipped).
- **Mobile deferred-GSAP attach & anchor accuracy:** Removed double-subtracted padding in mobile `measureBoxes()` (slashing first-tap tile jump from `12.5 px` to `<= 0.54 px`), and unified anchor navigation in `src/scrollNav.ts` (`whenGsapReady()`) so tapping `Lihat Portofolio` or Header links before scrolling on mobile lands directly at post-pin `#portofolio` (`0 px` offset vs `1,279 px` short previously).
- **Hover clarity, smooth pendulums & touch safety:** Guarded all CSS `:hover` rules inside `@media (hover: hover) and (pointer: fine)` (eliminating sticky mobile touch hovers) with `:active` press feedback; added perceptible WCAG AA/AAA hover states for Header nav/logo/`.mulai` (`0ms` bg transition), Services inactive tabs & Redesign `.handle` (`1.14x` scale + halo), `.btn-primary` (`#035c9c`, `6.91:1`), `.btn-ghost` (`11.17:1`), `.popular .btn-plan` (`#e3eff8`/`#17324a`, `11.17:1`), and `.pcard` elevation; replaced abrupt `fromTo` snaps on Pricing `.hanger` and Contact `.contact-logo`/`.cta-wa` with smooth pendulum timelines; matched `font-kerning: none; text-rendering: optimizeSpeed` on `.desk-lines` (reducing first-hover `h1` split width delta from `+2.91 px` to `0.25 px`); and increased mobile `.contact-list a` touch target height from `21 px` to `44 px`.
- **Post-fix Lighthouse 13.9.1 sanity check:** Desktop `/` **99 / 100 / 100 / 100** (`LCP 186 ms`, `TBT 46 ms`, `CLS 0`); Mobile `/` **98 / 100 / 100 / 100** (`LCP 1391 ms`, `TBT 136 ms`, `CLS 0`, `ForcedReflow 0 ms`, `ImgDelivery 100`, `0 B` GSAP on boot).

### Navbar Structural Alignment, Scroll-Sync & Smart Scroll-Up Headroom (`1efbb2b`, `a8902fd`, `184787d`)

- **Section-aligned order & dead-center brand lock:** Reordered navigation links to match true document sequence (`Beranda -> Layanan -> Harga | Logo | Portofolio -> Kontak -> Mulai`) and balanced left/right wings around `.brand-slot` so `.logo-btn` stays dead-center (`0.00 px`–`0.01 px` offset across Chromium, Firefox, and WebKit, both closed and open).
- **Compact mobile scrolled bar & monotonic scroll-sync:** Capped mobile `.header.solid::before` to `84 px` and replaced discrete scroll triggers with rAF-throttled scroll-synced `.solid` and active-link tracking across all sections.
- **Desktop Option 1 Smart Scroll-Up Headroom:** Reveals desktop nav after `140 px` of intentional upward scrolling (preventing accidental triggers from small trackpad nudges) and auto-closes cleanly after `2.6 s` of idle time unless explicitly pinned by hover or click.

---

## 4. WCAG 2.2 AA Accessibility & Live CSP Verification

- **Automated axe-core (`@axe-core/playwright`, WCAG 2.0/2.1/2.2 A & AA):** **0 violations** across desktop (menu closed & open), mobile (menu closed & open), `prefers-reduced-motion: reduce` (desktop & mobile), and `/404.html`.
- **Contrast verification:**
  - `.device-width`: `#0468ad` on `#f1f5f7` (`5.33:1`)
  - `.popular .btn-plan` & `:hover`: `#0468ad` on `#ffffff` (`5.85:1`) / `#17324a` on `#e3eff8` (`11.17:1`)
  - `.btn-primary:hover`: `#ffffff` on `#035c9c` (`6.91:1`)
  - `.msg-reply .bubble time`: `#ffffff` on `#0576c4` (`4.78:1`)
  - Scrolled Hero `<h1>`: `#6c7e8f` on `#f1f5f7` (`3.81:1` large text)
  - `--ghost-border`: `#778ea1` (`3.10:1` on `#f1f5f7` / `3.40:1` on `#ffffff`, WCAG 1.4.11 non-text UI contrast)
- **Live `public/_headers` CSP verification:** Verified in headless Chromium by injecting the exact `Content-Security-Policy` header from `public/_headers` (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`) across Intro, pointer interactions, lazy `Draggable`, full 10-section scroll, Services tabs/slider, Header menu, reduced motion, and `/404.html`: **0 `securitypolicyviolation` events**, **0 console errors**, **0 page errors**, **0 failed requests**.

---

## 5. Independent Review & Automated Testing

- **Independent code review verdict:** **`APPROVE`** (following resolution of all review findings: ScrollTrigger resize ordering + `refreshPriority`, full-page Intro `inert`, lazy `Draggable` `.catch()`, `wrangler.jsonc` `compatibility_date: "2026-12-16"`, `--ghost-border` contrast, `.crop` CSS cleanup, deterministic Header hover/click pointer state, and automated regression tests).
- **Automated suite (`tests/`):** 5 specs (`navigation.spec.ts`, `business-invariants.spec.ts`, `responsive.spec.ts`, `runtime-resilience.spec.ts`, `a11y.spec.ts`):
  - **49/49 Playwright + axe-core + live CSP tests passing** across Chromium `desktop` (`1280x800`) and `mobile` (`390x844`) — covering desktop Hero CTA 5-point hit-testing, unclipped `.tile` drags, `h1` split stability, Contact `.contact-logo` swing, mobile deferred-GSAP attach stability & `#portofolio` jump, zero sticky touch hover, `44 px` mobile contact link targets, section-aligned navbar order, `0.00 px` centered logo lock, `84 px` mobile `.solid::before` cap, scroll-synced active states, and Desktop Option 1 `140 px` scroll-up reveal + `2.6 s` auto-close — plus **40/40** (`--repeat-each=5`) zero-flake stress pass on `tests/navigation.spec.ts`.
  - `npm ci`, `npm run typecheck`, `npm run build`, `npm run deploy:check` (`wrangler deploy --dry-run`), `npm audit` (0 vulnerabilities across 153 audited packages), and `git diff --check` all pass.
- **Cross-browser verification (Chromium, Firefox `159.0`, WebKit `27.2`):**
  - Verified live across Desktop (`1280x800`), Mobile (`390x844`), and `prefers-reduced-motion: reduce` in real **Firefox `159.0`** and real **WebKit `27.2`** (Safari engine) alongside Chromium: **0 console errors**, **0 page errors**, **0 failed network requests**, and **0 px horizontal overflow** across all 3 engines.
  - Confirmed `Plus Jakarta Sans` font loaded, **14/14 rendered images** decoded (`naturalWidth > 0`), Intro completes & unmounts cleanly, Header logo center offset `<= 0.01 px` closed/open, exact nav order, `84 px` mobile `.solid::before`, Hero CTAs 5-point `elementFromPoint` clear, Pricing/Work/Contact intact, and reduced-motion desktop (`4/4` Progress panels visible, Work slides unstacked, Services tabs clickable) passing in all 3 engines.
  - **`Services.tsx` `display: contents` on `role="tablist"`:** Verified live via `getByRole` and `ariaSnapshot` to be **100% preserved** across **Chromium**, **Firefox `159.0`**, and **WebKit `27.2`** (`1 tablist`, `3 tabs`, `1 tabpanel`, `1 slider`), with `ArrowDown`/`ArrowRight`/`Home`/`End` keyboard navigation and Redesign `role="slider"` keyboard + drag passing in all 3 engines.
- **Subpath fallback verification (`VITE_BASE=/ewoothprofile/`, `83f3375`):**
  - Built and served under a strict `/ewoothprofile/` prefix (rejecting any root-path request with `404`): **0 failed / 404 requests**, **0 root-path leaks**, and **0 console/page errors**; `<link rel="icon">`, `<link rel="preload">` font, inlined `<style>` `@font-face` URL, **14/14 rendered `<img>`** (`favicon.png`, `favicon-32.png`, `work/{ewooth,pull,cocopra}-800.webp`), and all 5 JS chunks (`index`, `gsap`, `ScrollTrigger`, `heroMotion`, `Draggable`) returned `200 OK` under `/ewoothprofile/`. Default `VITE_BASE="/"` inlined `<style>` confirmed byte-for-byte identical.

---

## 6. Deployment Architecture, Live Release, Rollback & Recovery

### Production Release & Verification Record
- **Provider:** Cloudflare Workers Static Assets (`wrangler.jsonc`, `assets.directory: "./dist"`).
- **Live Production URL:** `https://ewoothprofile.r-pinontoan19.workers.dev/`
  - **Deployment ID:** `d61f758c-397b-4034-ad84-faf8515d813e` (`2026-12-19T13:46:54Z`, `100%` traffic, deployed from merged `main` `7a141f3`)
  - **Version ID:** `4f536143-39e5-4425-8e05-4c76551a42e5`
  - **Verified Pre-Merge Preview URL:** `https://pr-2-ewoothprofile.r-pinontoan19.workers.dev` (Version `05828ffb-cf2b-4fd9-bd3b-9dbb8eb9cc14`)
  - **Custom Domains (`production`, `enabled: true`):** `ewoot.my.id` & `www.ewoot.my.id` — verified live on Cloudflare edge (`104.21.67.230`) serving HTTP `200` on `/` (inline `<style>`, `0` external `.css`, `index-VQZJlP5f.js`, all 6 security headers, `Cache-Control: public, max-age=0, must-revalidate`) and real HTTP `404` on unknown paths serving branded Indonesian `404.html`.
- **Zone TLS Hardening (`ewoot.my.id`):** Patched `always_use_https` -> `"on"` (`success: true`); `min_tls_version` -> `"1.2"` is queued for immediate application once registrar `clientHold` clears and the zone transitions from `"moved"` to `"active"` (`HTTP 400 code 81436` while `"moved"`).
- **Independent Live Production QA (`APPROVE_PRODUCTION`):** Verified live on `https://ewoothprofile.r-pinontoan19.workers.dev/` across Desktop (`1280x800`), Mobile (`390x844`), `prefers-reduced-motion: reduce`, and `/nonexistent-prod-404-check` (real HTTP `404`): **0 console errors**, **0 page errors**, **0 `securitypolicyviolation` CSP violations**, **0 axe-core WCAG 2.0/2.1/2.2 A & AA violations**, `0 px` horizontal overflow, `14/14` decoded images, all interactive flows (Intro, Header order/centering/scroll-up, keyboard nav, Hero CTAs, Services tabs & slider), and all verbatim WhatsApp/Email/Instagram/Portfolio links intact.
- **Headers & 404:** `public/_headers` -> `dist/_headers`; `public/404.html` -> `dist/404.html` (`not_found_handling: "404-page"`).
- **CI Verification:** `.github/workflows/verify.yml` runs on PRs to `main` (`npm ci`, `npm run build`, `npx wrangler deploy --dry-run`, `npm audit --audit-level=high`, static asset checks, and `49/49` Playwright + axe-core E2E checks).
- **Legacy GitHub Pages Removed:** Obsolete legacy GitHub Pages site (`build_type: "legacy"`) was disabled via `DELETE /repos/Woot-Studio/ewoothprofile/pages` and confirmed `404 Not Found`. `.github/workflows/deploy.yml` remains strictly manual `workflow_dispatch` fallback with configurable `base_path` (`VITE_BASE`), backed by `BASE_URL`-aware runtime, HTML, and inlined-CSS asset resolution (`83f3375`; verified live with `0` 404s under `VITE_BASE=/ewoothprofile/`).

### Rollback & Recovery Procedures
1. **Instant Cloudflare Workers Rollback (via Wrangler):**
   ```bash
   npx wrangler deployments list
   npx wrangler rollback
   ```
   - **Verified previous known-good production version:** Version `#15` (`afc0fccf-1c50-4051-8877-55afe09d692b`, Deployment `f4f11099-72b7-4512-bf88-4e8243f08fe6`, `2026-11-09T18:27:10Z`) — immediately restores prior edge traffic without rebuilding.
2. **Git Revert Deploy:** Revert the offending commit on `main` (`git revert <sha>`) and deploy via `npm ci && npm run deploy` after authenticating with `npx wrangler login` (or a scoped Cloudflare API token).
3. **Manual GitHub Pages Fallback:** Re-enable GitHub Pages in repo settings and trigger **Actions -> Deploy (Manual GitHub Pages Fallback) -> Run workflow** with `base_path: /ewoothprofile/` (or `/` with a custom domain).

---

## 7. Remaining External Owner Actions (Outside Repository)

1. **URGENT — Clear Custom Domain `ewoot.my.id` Registrar `clientHold` & Complete TLS 1.2 Hardening:**
   - Authoritative PANDI RDAP confirms `EWOOT.MY.ID` is registered through `2027-11-08T23:59:59Z` and delegated to `elijah.ns.cloudflare.com` and `lola.ns.cloudflare.com` (`secureDNS.delegationSigned: false`).
   - Direct authoritative TCP DNS queries to `elijah.ns.cloudflare.com` and direct HTTPS requests to Cloudflare edge (`104.21.67.230`) confirm Cloudflare DNS, TLS (3 active certificate packs), and the new hardened Workers production deployment (`4f536143-39e5-4425-8e05-4c76551a42e5`) are live and serving HTTP `200` for both `ewoot.my.id` and `www.ewoot.my.id`.
   - Public recursive resolvers return `NXDOMAIN` — and Cloudflare currently marks Zone `f0a14c57dbc1d08a75b9edca1177bfc5` as **`"moved"`** — solely because the registrar (**PT Registrasi Neva Angkasa**, `admin@rna.id`, PANDI Registrar ID `1`) placed EPP status **`client hold`** on `2026-12-08T19:00:52Z` (30 days post-registration — typical registrant email/KYC verification hold).
   - **Action required (domain owner):** Complete registrar verification / clear `clientHold` promptly in the registrar portal or with `admin@rna.id` so public DNS resumes and Cloudflare does not auto-purge the `"moved"` zone. Once the zone status returns to `"active"`, update **SSL/TLS -> Edge Certificates -> Minimum TLS Version** to **`1.2`** (currently blocked by Cloudflare error `81436` while `"moved"`).
2. **Cloudflare `Workers Builds: ewoothprofile` Dashboard Build Config:**
   - `Workers Builds: ewoothprofile` (Cloudflare account `28f2e8fdd784e830a45f67aea76b013d`) failed on Git-connected pushes even though `npm ci`, `npm run build`, `npx wrangler deploy --dry-run`, `npx wrangler versions upload`, and live production `npx wrangler deploy` all succeeded cleanly. The Builds API (`/builds/builds/{uuid}/logs` and `/builds/workers/ewoothprofile/triggers`) returned `403 code 12004` because the temporary release token did not include `Account -> Workers Builds Configuration: Read/Edit`.
   - **Action required (Cloudflare account owner):** Inspect the Workers Builds dashboard log & trigger settings for service `ewoothprofile` (Build Command `npm run build`, Deploy Command `npx wrangler deploy`, Non-production Deploy Command `npx wrangler versions upload`, Node version `22`, root directory `/`) so future Git pushes auto-deploy cleanly.
3. **Temporary Cloudflare API Token Hygiene:**
   - The local `.env.local` file used during preview/production deployment was deleted immediately after live production verification (`APPROVE_PRODUCTION`). Rotate or revoke the temporary Cloudflare API token in **Cloudflare Dashboard -> My Profile -> API Tokens** if no longer needed for CLI operations.
