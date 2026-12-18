import { expect, test } from "@playwright/test";

test.describe("Runtime Resilience, Animations & Reduced Motion", () => {
  test("Intro animation completes, unmounts cleanly, sets sessionStorage, and skips meter on revisit", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    // Intro initially present, main inert
    await expect(page.locator(".intro")).toHaveCount(1);
    expect(await page.evaluate(() => document.querySelector<HTMLElement>("main")?.inert)).toBe(true);

    // Wait for intro to finish & unmount cleanly
    await expect(page.locator(".intro")).toHaveCount(0, { timeout: 6000 });
    const afterIntro = await page.evaluate(() => {
      const btn = document.querySelector<HTMLElement>(".logo-btn")!;
      return {
        waiting: btn.classList.contains("waiting"),
        logoOpacity: parseFloat(getComputedStyle(btn).opacity),
        mainInert: document.querySelector<HTMLElement>("main")?.inert,
        stored: sessionStorage.getItem("ewooth-intro"),
      };
    });
    expect(afterIntro).toEqual({
      waiting: false,
      logoOpacity: 1,
      mainInert: false,
      stored: "1",
    });

    // Revisit reload: intro meter starts hidden and finishes much faster (< 2s)
    await page.reload({ waitUntil: "domcontentloaded" });
    const meterHiddenOrDone = await page.evaluate(() => {
      const meter = document.querySelector<HTMLElement>(".intro-meter");
      return !meter || meter.hidden;
    });
    expect(meterHiddenOrDone).toBe(true);
    await expect(page.locator(".intro")).toHaveCount(0, { timeout: 3000 });
    await expect(page.locator(".logo-btn")).toHaveCSS("opacity", "1");
  });

  test("survives blocked sessionStorage getter (SecurityError) with zero page errors", async ({ browser, isMobile }) => {
    const context = await browser.newContext({
      viewport: isMobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile,
      hasTouch: isMobile,
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await page.addInitScript(() => {
      Object.defineProperty(window, "sessionStorage", {
        configurable: true,
        get() {
          throw new DOMException("Access is denied for this document.", "SecurityError");
        },
      });
    });

    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator(".intro")).toHaveCount(0, { timeout: 6000 });
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator(".logo-btn")).toHaveCSS("opacity", "1");
    expect(pageErrors).toEqual([]);
    await context.close();
  });

  test("survives blocked sessionStorage.setItem (QuotaExceededError) without stranding intro", async ({
    browser,
    isMobile,
  }) => {
    const context = await browser.newContext({
      viewport: isMobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile,
      hasTouch: isMobile,
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await page.addInitScript(() => {
      Storage.prototype.setItem = function () {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      };
    });

    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator(".intro")).toHaveCount(0, { timeout: 6000 });
    await expect(page.locator(".logo-btn")).toHaveCSS("opacity", "1");
    expect(await page.evaluate(() => document.querySelector<HTMLElement>("main")?.inert)).toBe(false);
    expect(pageErrors).toEqual([]);
    await context.close();
  });

  test("prefers-reduced-motion: reduce renders all sections cleanly, interactively, and never fetches Draggable", async ({
    browser,
    isMobile,
  }) => {
    const context = await browser.newContext({
      viewport: isMobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile,
      hasTouch: isMobile,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const requests: string[] = [];
    const pageErrors: string[] = [];
    page.on("request", (req) => requests.push(req.url()));
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await page.goto("/", { waitUntil: "networkidle" });
    await page.waitForTimeout(300);

    // 1. Intro skipped immediately, Header logo visible
    await expect(page.locator(".intro")).toHaveCount(0);
    await expect(page.locator(".logo-btn")).toHaveCSS("opacity", "1");
    await expect(page.locator(".logo-btn")).not.toHaveClass(/\bwaiting\b/);

    // 2. Hero CTAs are NOT covered by .browser & hit-test lands on CTA
    const heroRm = await page.evaluate(() => {
      const cta = document.querySelector<HTMLElement>(".hero-ctas a.btn-primary")!;
      const r = cta.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const browserRect = document.querySelector<HTMLElement>(".browser")!.getBoundingClientRect();
      // Check all 7 art tiles sit above browser::before
      const tileZ = [...document.querySelectorAll<HTMLElement>(".browser .art")].map((el) =>
        parseInt(getComputedStyle(el).zIndex || "0", 10),
      );
      return {
        ctaHit: !!hit?.closest(".hero-ctas"),
        ctaAboveBrowser: r.bottom <= browserRect.top + 1,
        tileZ,
      };
    });
    expect(heroRm.ctaHit).toBe(true);
    expect(heroRm.ctaAboveBrowser).toBe(true);
    expect(heroRm.tileZ.every((z) => z >= 1)).toBe(true);

    // 3. Progress: all 4 panels visible inside viewport width (not clipped off-screen)
    const progressPanels = await page.evaluate(() => {
      const iw = window.innerWidth;
      return [...document.querySelectorAll<HTMLElement>("#proses .panel")].map((el) => {
        const r = el.getBoundingClientRect();
        return { width: r.width, height: r.height, inXBounds: r.left >= -1 && r.right <= iw + 1 };
      });
    });
    expect(progressPanels).toHaveLength(4);
    for (const p of progressPanels) {
      expect(p.width).toBeGreaterThan(100);
      expect(p.height).toBeGreaterThan(100);
      expect(p.inXBounds).toBe(true);
    }

    // 4. Services: interactive via click & keyboard in reduced motion
    await page.locator("#service-tab-landing").click();
    await expect(page.locator("#service-tab-landing")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#service-panel-landing")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(page.locator("#service-tab-redesign")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#service-panel-redesign")).toBeVisible();

    // 5. Work: all 3 slides stacked vertically, .screen-off hidden, all 3 CTAs clickable
    const workSlides = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("#portofolio .wslide")].map((s) => ({
        slug: s.dataset.slug,
        top: Math.round(s.getBoundingClientRect().top + window.scrollY),
        screenOffDisplay: getComputedStyle(s.querySelector<HTMLElement>(".screen-off")!).display,
      })),
    );
    expect(workSlides).toHaveLength(3);
    expect(workSlides[1].top).toBeGreaterThan(workSlides[0].top + 100);
    expect(workSlides[2].top).toBeGreaterThan(workSlides[1].top + 100);
    for (const s of workSlides) {
      expect(s.screenOffDisplay).toBe("none");
    }

    // Hit-test each Work CTA after scrolling it into view
    for (const slug of ["ewooth", "pull", "cocopra"]) {
      const cta = page.locator(`.wslide[data-slug="${slug}"] a.work-cta`);
      await cta.scrollIntoViewIfNeeded();
      const hitSlug = await cta.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return hit?.closest<HTMLElement>(".wslide")?.dataset.slug ?? null;
      });
      expect(hitSlug).toBe(slug);
    }

    // 6. Draggable chunk MUST NOT be fetched in reduced motion
    expect(requests.some((u) => /Draggable/i.test(u))).toBe(false);
    expect(pageErrors).toEqual([]);

    await context.close();
  });

  test("Services tabs & Redesign slider work via click, keyboard, and drag", async ({ page }) => {
    await page.goto("/?nointro=1", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      document.getElementById("layanan")?.scrollIntoView({ behavior: "instant" });
    });
    await page.waitForTimeout(300);

    const tabCompro = page.locator("#service-tab-compro");
    const tabLanding = page.locator("#service-tab-landing");
    const tabRedesign = page.locator("#service-tab-redesign");

    // Click tab 2 -> active & aria-selected syncs
    await tabLanding.click();
    await expect(tabLanding).toHaveAttribute("aria-selected", "true");
    await expect(tabCompro).toHaveAttribute("aria-selected", "false");
    await expect(page.locator("#service-panel-landing")).toBeVisible();

    // Keyboard navigation: ArrowDown, ArrowUp, End, Home, ArrowRight, ArrowLeft
    await tabLanding.focus();
    await page.keyboard.press("ArrowDown");
    await expect(tabRedesign).toBeFocused();
    await expect(tabRedesign).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("Home");
    await expect(tabCompro).toBeFocused();
    await expect(tabCompro).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("End");
    await expect(tabRedesign).toBeFocused();
    await expect(tabRedesign).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("ArrowLeft");
    await expect(tabLanding).toBeFocused();
    await expect(tabLanding).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("ArrowRight");
    await expect(tabRedesign).toBeFocused();
    await expect(tabRedesign).toHaveAttribute("aria-selected", "true");

    // Wait for desktop scrub (1s) to bring redesign layer visible
    await expect(page.locator(".slayer.redesign")).toBeVisible();
    await page.waitForTimeout(1150);

    // Redesign slider keyboard interaction
    const slider = page.locator('.slayer.redesign [role="slider"]');
    await expect(slider).toHaveAttribute("tabindex", "0");
    await slider.focus();
    const beforeVal = Number(await slider.getAttribute("aria-valuenow"));
    await page.keyboard.press("ArrowRight");
    const afterRight = Number(await slider.getAttribute("aria-valuenow"));
    expect(afterRight).toBe(Math.min(88, beforeVal + 5));

    await page.keyboard.press("ArrowLeft");
    const afterLeft = Number(await slider.getAttribute("aria-valuenow"));
    expect(afterLeft).toBe(beforeVal);

    // Redesign slider pointer drag interaction
    const redesignBox = await page.locator(".slayer.redesign").boundingBox();
    const sliderBox = await slider.boundingBox();
    expect(redesignBox).not.toBeNull();
    expect(sliderBox).not.toBeNull();
    if (redesignBox && sliderBox) {
      const startX = sliderBox.x + sliderBox.width / 2;
      const startY = sliderBox.y + sliderBox.height / 2;
      const targetX = redesignBox.x + redesignBox.width * 0.35;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(targetX, startY, { steps: 6 });
      await page.mouse.up();
      const draggedVal = Number(await slider.getAttribute("aria-valuenow"));
      expect(draggedVal).toBeGreaterThanOrEqual(25);
      expect(draggedVal).toBeLessThanOrEqual(45);
    }
  });

  test("ScrollTrigger integrity, Hero rAF idle stop, browser-chrome dots, and refresh/history resilience", async ({
    page,
    isMobile,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await page.goto("/?nointro=1", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);

    // Hero browser-chrome dots must NOT blink (no .dots blink collision with Support .typing-dots)
    const dotAnimation = await page.evaluate(() => {
      const dot = document.querySelector<HTMLElement>(".browser-chrome .dots i")!;
      return getComputedStyle(dot).animationName;
    });
    expect(dotAnimation).toBe("none");

    if (!isMobile) {
      // Desktop: Hero Draggable loads and survives scrolling down & returning to top
      const tileDrag = page.locator('.tile[data-id="nav"] .tile-drag');
      await expect
        .poll(() => tileDrag.evaluate((el) => getComputedStyle(el).cursor), { timeout: 5000 })
        .toBe("grab");

      // Scroll down past Hero 4% threshold, wait, then return to top
      await page.evaluate(() => window.scrollTo({ top: 500, behavior: "instant" }));
      await page.waitForTimeout(250);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForTimeout(250);

      // Must be re-enabled (cursor back to "grab")
      await expect
        .poll(() => tileDrag.evaluate((el) => getComputedStyle(el).cursor), { timeout: 3000 })
        .toBe("grab");

      // Hero rAF settles/stops when idle — count style mutations on .ch spans over 450ms with no input
      await page.waitForTimeout(700);
      const idleMutations = await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            let count = 0;
            const h1 = document.querySelector(".desk-lines")!;
            const mo = new MutationObserver((records) => {
              count += records.length;
            });
            mo.observe(h1, { attributes: true, subtree: true, attributeFilter: ["style"] });
            setTimeout(() => {
              mo.disconnect();
              resolve(count);
            }, 450);
          }),
      );
      expect(idleMutations).toBe(0);

      // Devices must NOT mutate offscreen when scrolled to #harga
      await page.evaluate(() => {
        document.getElementById("harga")?.scrollIntoView({ behavior: "instant" });
      });
      await page.waitForTimeout(350);
      const devBefore = await page.locator(".device-width").textContent();
      await page.waitForTimeout(1800);
      const devAfter = await page.locator(".device-width").textContent();
      expect(devAfter).toBe(devBefore);
    } else {
      // Mobile: Progress scrubbed section MUST reach Panel 4 ("Live" / namabisnis.com)
      const reachedPanel4 = await page.evaluate(() => {
        const sec = document.getElementById("proses")!;
        const rect = sec.getBoundingClientRect();
        const bottomScroll = window.scrollY + rect.top + sec.offsetHeight - window.innerHeight;
        window.scrollTo({ top: bottomScroll, behavior: "instant" });
        return true;
      });
      expect(reachedPanel4).toBe(true);
      await page.waitForTimeout(300);
      await expect(page.locator("#proses .panel").nth(3)).toHaveClass(/\bon\b/);
    }

    // History pushState via nav + back/forward + page reload stability
    if (isMobile) {
      await page.locator(".logo-btn").tap();
    } else {
      await page.locator(".nav-shell").hover();
    }
    await page.locator('nav#site-nav a[href="#harga"]').first().click();
    await page.waitForTimeout(300);
    expect(page.url()).toContain("#harga");

    if (isMobile) {
      await page.locator(".logo-btn").tap();
    } else {
      await page.locator(".nav-shell").hover();
    }
    await page.locator('nav#site-nav a[href="#kontak"]').first().click();
    await page.waitForTimeout(300);
    expect(page.url()).toContain("#kontak");

    await page.goBack();
    await page.waitForTimeout(200);
    expect(page.url()).toContain("#harga");

    await page.goForward();
    await page.waitForTimeout(200);
    expect(page.url()).toContain("#kontak");

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("h1")).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
