import { expect, test } from "@playwright/test";

const VIEWPORTS: ReadonlyArray<{ width: number; height: number }> = [
  { width: 320, height: 568 },
  { width: 360, height: 740 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 820, height: 1180 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

test.describe("Responsive Layout Across All 11 Target Viewports", () => {
  for (const vp of VIEWPORTS) {
    test(`viewport ${vp.width}x${vp.height} has zero horizontal overflow and clean section geometry`, async ({
      browser,
    }) => {
      const isMobileVp = vp.width < 768;
      const context = await browser.newContext({
        viewport: vp,
        isMobile: isMobileVp,
        hasTouch: isMobileVp,
      });
      const page = await context.newPage();

      await page.goto("/?nointro=1", { waitUntil: "networkidle" });
      if (!isMobileVp) {
        await page.waitForFunction(
          () => document.querySelector(".hero")?.classList.contains("hero-ready"),
          { timeout: 10000 },
        );
      }
      await page.waitForTimeout(300);

      // 1. Hero checks + initial overflow + desktop CTA hit-testing
      const heroCheck = await page.evaluate(() => {
        const iw = window.innerWidth;
        const sw = document.documentElement.scrollWidth;
        const bodyRect = document.querySelector<HTMLElement>(".hero-body")!.getBoundingClientRect();
        const ctasRect = document.querySelector<HTMLElement>(".hero-ctas")!.getBoundingClientRect();
        const mini = document.querySelector<HTMLElement>(".art-mini")!;
        const wa = document.querySelector<HTMLElement>(".art-wa")!;
        const preTiles = [...document.querySelectorAll<HTMLElement>(".hero .tile")].map((t) => {
          const r = t.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        });
        const ctaHits = [...document.querySelectorAll<HTMLAnchorElement>(".hero-ctas a")].map((a) => {
          const r = a.getBoundingClientRect();
          const allClear = [0.1, 0.25, 0.5, 0.75, 0.9].every((f) => {
            const hit = document.elementFromPoint(r.left + r.width * f, r.top + r.height / 2);
            return hit === a || (hit !== null && a.contains(hit));
          });
          return { label: (a.textContent ?? "").trim(), allClear };
        });
        return {
          iw,
          sw,
          heroBodyOverlapsCtas: bodyRect.bottom > ctasRect.top + 1,
          miniClipY: mini.scrollHeight - mini.clientHeight,
          miniClipX: mini.scrollWidth - mini.clientWidth,
          waClipX: wa.scrollWidth - wa.clientWidth,
          preTiles,
          ctaHits,
        };
      });
      expect(heroCheck.sw, `Horizontal overflow at Hero (${vp.width}px)`).toBeLessThanOrEqual(heroCheck.iw);
      expect(heroCheck.heroBodyOverlapsCtas, `Hero body overlaps CTAs at ${vp.width}px`).toBe(false);
      expect(heroCheck.miniClipY, `.art-mini vertical clip at ${vp.width}px`).toBeLessThanOrEqual(2);
      expect(heroCheck.miniClipX, `.art-mini horizontal clip at ${vp.width}px`).toBeLessThanOrEqual(2);
      expect(heroCheck.waClipX, `.art-wa horizontal clip at ${vp.width}px`).toBeLessThanOrEqual(2);
      for (const cta of heroCheck.ctaHits) {
        expect(cta.allClear, `Hero CTA "${cta.label}" occluded at ${vp.width}px`).toBe(true);
      }

      // 1b. Mobile deferred-GSAP attach must NOT cause a tile geometry jump (regression guard for -12px padding snap)
      if (isMobileVp) {
        await page.touchscreen.tap(20, 20);
        await page.waitForFunction(
          () => document.querySelector<HTMLElement>(".hero .tile")?.style.position === "absolute",
          { timeout: 10000 },
        );
        const maxTileJumpPx = await page.evaluate((preTiles) => {
          const post = [...document.querySelectorAll<HTMLElement>(".hero .tile")].map((t) => {
            const r = t.getBoundingClientRect();
            return { x: r.x, y: r.y, w: r.width, h: r.height };
          });
          return Math.max(
            ...post.map((pt, i) =>
              Math.max(
                Math.abs(pt.x - preTiles[i].x),
                Math.abs(pt.y - preTiles[i].y),
                Math.abs(pt.w - preTiles[i].w),
                Math.abs(pt.h - preTiles[i].h),
              ),
            ),
          );
        }, heroCheck.preTiles);
        expect(maxTileJumpPx, `Mobile Hero tiles jumped ${maxTileJumpPx.toFixed(1)}px on GSAP attach at ${vp.width}px`).toBeLessThanOrEqual(1.5);
      }

      // 2. Mobile nav fits inside viewport when opened
      if (isMobileVp) {
        await page.locator(".logo-btn").tap();
        await expect(page.locator("header.header")).toHaveClass(/\bopen\b/);
        await page.waitForTimeout(450);
        const navBounds = await page.evaluate(() => {
          const wings = [...document.querySelectorAll<HTMLElement>(".header .wing")].map((w) => {
            const r = w.getBoundingClientRect();
            return { left: r.left, right: r.right };
          });
          return { iw: window.innerWidth, sw: document.documentElement.scrollWidth, wings };
        });
        expect(navBounds.sw).toBeLessThanOrEqual(navBounds.iw);
        for (const w of navBounds.wings) {
          expect(w.left).toBeGreaterThanOrEqual(-1);
          expect(w.right).toBeLessThanOrEqual(navBounds.iw + 1);
        }
        await page.locator(".logo-btn").tap();
        await expect(page.locator("header.header")).not.toHaveClass(/\bopen\b/);
      }

      // 3. Support section check (esp. 320px .mc-preview unclipped)
      await page.evaluate(() => {
        document.getElementById("dukungan")?.scrollIntoView({ behavior: "instant" });
      });
      await page.waitForTimeout(200);
      const supportCheck = await page.evaluate(() => {
        const preview = document.querySelector<HTMLElement>(".mc-preview")!;
        return {
          sw: document.documentElement.scrollWidth,
          iw: window.innerWidth,
          previewClipX: preview.scrollWidth - preview.clientWidth,
          previewClipY: preview.scrollHeight - preview.clientHeight,
        };
      });
      expect(supportCheck.sw).toBeLessThanOrEqual(supportCheck.iw);
      expect(supportCheck.previewClipX, `.mc-preview X clip at ${vp.width}px`).toBeLessThanOrEqual(2);
      expect(supportCheck.previewClipY, `.mc-preview Y clip at ${vp.width}px`).toBeLessThanOrEqual(2);

      // 4. Services section: switch to Landing Page tab and verify .offer & CTA button aren't squished/clipped
      await page.evaluate(() => {
        document.getElementById("layanan")?.scrollIntoView({ behavior: "instant" });
      });
      await page.waitForTimeout(200);
      await page.locator("#service-tab-landing").click();
      await page.waitForTimeout(350);
      const servicesCheck = await page.evaluate(() => {
        const sbrowser = document.querySelector<HTMLElement>(".sbrowser")!.getBoundingClientRect();
        const offerCta = document.querySelector<HTMLElement>(".offer b")!.getBoundingClientRect();
        return {
          sw: document.documentElement.scrollWidth,
          iw: window.innerWidth,
          offerCtaHeight: offerCta.height,
          offerBottomInsideBrowser: offerCta.bottom <= sbrowser.bottom + 2,
        };
      });
      expect(servicesCheck.sw).toBeLessThanOrEqual(servicesCheck.iw);
      expect(servicesCheck.offerCtaHeight, `.offer CTA height at ${vp.width}px`).toBeGreaterThanOrEqual(36);
      expect(servicesCheck.offerBottomInsideBrowser, `.offer clipped at ${vp.width}px`).toBe(true);

      // 5. Pricing cards & CTA buttons clean (esp. 768/820px)
      await page.evaluate(() => {
        document.getElementById("harga")?.scrollIntoView({ behavior: "instant" });
      });
      await page.waitForTimeout(200);
      const pricingCheck = await page.evaluate(() => {
        const iw = window.innerWidth;
        const cards = [...document.querySelectorAll<HTMLElement>("#harga .pcard")].map((card) => {
          const cr = card.getBoundingClientRect();
          const btn = card.querySelector<HTMLElement>(".btn-plan")!;
          const br = btn.getBoundingClientRect();
          return {
            cardRight: cr.right,
            btnHeight: br.height,
            btnFitsCard: br.left >= cr.left - 1 && br.right <= cr.right + 1 && br.bottom <= cr.bottom + 1,
            btnScrollOverflow: btn.scrollWidth - btn.clientWidth,
          };
        });
        return { sw: document.documentElement.scrollWidth, iw, cards };
      });
      expect(pricingCheck.sw).toBeLessThanOrEqual(pricingCheck.iw);
      for (const c of pricingCheck.cards) {
        expect(c.cardRight).toBeLessThanOrEqual(pricingCheck.iw + 1);
        expect(c.btnFitsCard, `Pricing CTA overflowed card at ${vp.width}px`).toBe(true);
        expect(c.btnScrollOverflow, `Pricing CTA text overflow at ${vp.width}px`).toBeLessThanOrEqual(2);
        expect(c.btnHeight).toBeGreaterThanOrEqual(42);
      }

      // 6. Contact logo proper size (~148px wide, NOT inflated 329x380) & Footer intact
      await page.evaluate(() => {
        document.getElementById("kontak")?.scrollIntoView({ behavior: "instant" });
      });
      // Wait for Contact's 0.9s reveal tween (scale 0.28 -> 1) to finish before measuring bounding rect
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const el = document.querySelector<HTMLElement>(".contact-logo")!;
              return parseFloat(getComputedStyle(el).opacity);
            }),
          { timeout: 3000 },
        )
        .toBeGreaterThan(0.98);
      await page.waitForTimeout(400);
      const contactFooterCheck = await page.evaluate(() => {
        const iw = window.innerWidth;
        const logoEl = document.querySelector<HTMLElement>(".contact-logo .logo")!;
        const logoRect = logoEl.getBoundingClientRect();
        const footerRect = document.querySelector<HTMLElement>("footer.footer")!.getBoundingClientRect();
        const contactLinkHeights = [...document.querySelectorAll<HTMLAnchorElement>(".contact-list a")].map(
          (a) => a.getBoundingClientRect().height,
        );
        return {
          sw: document.documentElement.scrollWidth,
          iw,
          logoLayoutWidth: logoEl.offsetWidth,
          logoLayoutHeight: logoEl.offsetHeight,
          logoWidth: Math.round(logoRect.width),
          logoHeight: Math.round(logoRect.height),
          footerWidth: Math.round(footerRect.width),
          footerHeight: Math.round(footerRect.height),
          contactLinkHeights,
        };
      });
      expect(contactFooterCheck.sw).toBeLessThanOrEqual(contactFooterCheck.iw);
      expect(contactFooterCheck.logoLayoutWidth).toBe(148);
      expect(contactFooterCheck.logoLayoutHeight).toBe(171);
      expect(contactFooterCheck.logoWidth).toBeGreaterThanOrEqual(140);
      expect(contactFooterCheck.logoWidth).toBeLessThanOrEqual(160);
      expect(contactFooterCheck.logoHeight).toBeGreaterThanOrEqual(165);
      expect(contactFooterCheck.logoHeight).toBeLessThanOrEqual(180);
      expect(contactFooterCheck.footerWidth).toBeLessThanOrEqual(contactFooterCheck.iw + 1);
      expect(contactFooterCheck.footerHeight).toBeGreaterThan(24);
      if (isMobileVp) {
        for (const h of contactFooterCheck.contactLinkHeights) {
          expect(h, `Mobile .contact-list a touch target < 44px at ${vp.width}px`).toBeGreaterThanOrEqual(44);
        }
      }

      // 7. Tablet/Desktop Work s8 crop geometry check (768–1024px: .crop.c1 must not overlap .wcopy, .crop.c2 within viewport)
      if (vp.width >= 768 && vp.width <= 1024) {
        await page.goto("/?shot=s8", { waitUntil: "networkidle" });
        await page.waitForTimeout(1300);
        const workCropCheck = await page.evaluate(() => {
          const iw = window.innerWidth;
          const slide = document.querySelector<HTMLElement>('.wslide[data-slug="cocopra"]')!;
          const copy = slide.querySelector<HTMLElement>(".wcopy")!.getBoundingClientRect();
          const c1 = slide.querySelector<HTMLElement>(".crop.c1")!.getBoundingClientRect();
          const c2 = slide.querySelector<HTMLElement>(".crop.c2")!.getBoundingClientRect();
          const c1OverlapsCopy = !(
            c1.right <= copy.left + 1 ||
            c1.left >= copy.right - 1 ||
            c1.bottom <= copy.top + 1 ||
            c1.top >= copy.bottom - 1
          );
          return {
            sw: document.documentElement.scrollWidth,
            iw,
            c1OverlapsCopy,
            c1Left: Math.round(c1.left),
            copyRight: Math.round(copy.right),
            c2Right: Math.round(c2.right),
          };
        });
        expect(workCropCheck.sw).toBeLessThanOrEqual(workCropCheck.iw);
        expect(
          workCropCheck.c1OverlapsCopy,
          `.crop.c1 overlapped .wcopy at ${vp.width}px (c1.left=${workCropCheck.c1Left}, copy.right=${workCropCheck.copyRight})`,
        ).toBe(false);
        expect(
          workCropCheck.c2Right,
          `.crop.c2 clipped right edge at ${vp.width}px (c2.right=${workCropCheck.c2Right})`,
        ).toBeLessThanOrEqual(workCropCheck.iw + 1);
      }

      await context.close();
    });
  }
});
