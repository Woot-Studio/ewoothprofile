import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

function readCspFromHeaders(): string {
  const raw = fs.readFileSync(path.resolve("public/_headers"), "utf-8");
  const match = raw.match(/^\s*Content-Security-Policy:\s*(.+)$/m);
  if (!match) throw new Error("Content-Security-Policy header not found in public/_headers");
  return match[1].trim();
}

test.describe("Runtime Resilience, Animations & Reduced Motion", () => {
  test("Intro animation completes, keeps background inert during curtain, unmounts cleanly, sets sessionStorage, and skips meter on revisit", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // While .intro is visible, skip link, header, main, and footer must ALL be inert
    await expect(page.locator(".intro")).toHaveCount(1);
    const duringIntro = await page.evaluate(() => {
      const btn = document.querySelector<HTMLElement>(".logo-btn");
      const r = btn?.getBoundingClientRect();
      return {
        skipInert: document.querySelector<HTMLElement>("a.skip")?.inert,
        headerInert: document.querySelector<HTMLElement>("header.header")?.inert,
        mainInert: document.querySelector<HTMLElement>("main#main-content")?.inert,
        footerInert: document.querySelector<HTMLElement>("footer.footer")?.inert,
        cx: r ? r.left + r.width / 2 : null,
        cy: r ? r.top + r.height / 2 : null,
      };
    });
    expect({
      skipInert: duringIntro.skipInert,
      headerInert: duringIntro.headerInert,
      mainInert: duringIntro.mainInert,
      footerInert: duringIntro.footerInert,
    }).toEqual({
      skipInert: true,
      headerInert: true,
      mainInert: true,
      footerInert: true,
    });

    // Attempting to click/tap the logo button coordinates behind the active Intro curtain must NOT open the menu
    expect(duringIntro.cx).not.toBeNull();
    expect(duringIntro.cy).not.toBeNull();
    if (duringIntro.cx !== null && duringIntro.cy !== null) {
      if (isMobile) {
        await page.touchscreen.tap(duringIntro.cx, duringIntro.cy);
      } else {
        await page.mouse.click(duringIntro.cx, duringIntro.cy);
      }
      const afterCurtainTap = await page.evaluate(() => ({
        introStillPresent: Boolean(document.querySelector(".intro")),
        headerOpen: document.querySelector("header.header")?.classList.contains("open") ?? false,
      }));
      expect(afterCurtainTap).toEqual({ introStillPresent: true, headerOpen: false });
    }

    // Wait for intro to finish & unmount cleanly
    await expect(page.locator(".intro")).toHaveCount(0, { timeout: 6000 });
    const afterIntro = await page.evaluate(() => {
      const btn = document.querySelector<HTMLElement>(".logo-btn")!;
      return {
        waiting: btn.classList.contains("waiting"),
        logoOpacity: parseFloat(getComputedStyle(btn).opacity),
        skipInert: document.querySelector<HTMLElement>("a.skip")?.inert,
        headerInert: document.querySelector<HTMLElement>("header.header")?.inert,
        mainInert: document.querySelector<HTMLElement>("main#main-content")?.inert,
        footerInert: document.querySelector<HTMLElement>("footer.footer")?.inert,
        stored: sessionStorage.getItem("ewooth-intro"),
      };
    });
    expect(afterIntro).toEqual({
      waiting: false,
      logoOpacity: 1,
      skipInert: false,
      headerInert: false,
      mainInert: false,
      footerInert: false,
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

  test("Services tabs & Redesign slider work via click, keyboard, and drag", async ({ page, isMobile }) => {
    await page.goto("/?nointro=1", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      document.getElementById("layanan")?.scrollIntoView({ behavior: "instant" });
    });
    await expect(page.locator("#service-tab-compro")).toBeVisible();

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

    // Wait deterministically for scrub to settle and redesign layer + slider to finish animating
    const redesignLayer = page.locator(".slayer.redesign");
    const slider = page.locator('.slayer.redesign [role="slider"]');
    await expect(redesignLayer).toBeVisible();
    await expect
      .poll(
        () =>
          redesignLayer.evaluate((el) => ({
            opacity: parseFloat(getComputedStyle(el).opacity),
            visibility: getComputedStyle(el).visibility,
          })),
        { timeout: 4000 },
      )
      .toEqual({ opacity: 1, visibility: "visible" });
    if (!isMobile) {
      await expect
        .poll(async () => Number(await slider.getAttribute("aria-valuenow")), { timeout: 4000 })
        .toBe(20);
    }

    // Redesign slider keyboard interaction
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
    const requestedUrls: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    page.on("request", (req) => requestedUrls.push(req.url()));

    await page.goto("/?nointro=1", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);

    // Hero browser-chrome dots must NOT blink (no .dots blink collision with Support .typing-dots)
    const dotAnimation = await page.evaluate(() => {
      const dot = document.querySelector<HTMLElement>(".browser-chrome .dots i")!;
      return getComputedStyle(dot).animationName;
    });
    expect(dotAnimation).toBe("none");

    if (!isMobile) {
      // Desktop: Draggable chunk MUST NOT be fetched during initial boot before pointer interaction
      expect(requestedUrls.some((u) => /Draggable/i.test(u))).toBe(false);

      const tileDrag = page.locator('.tile[data-id="nav"] .tile-drag');
      await expect
        .poll(() => tileDrag.evaluate((el) => getComputedStyle(el).cursor), { timeout: 5000 })
        .toBe("grab");

      // Moving pointer into #beranda lazily loads Draggable chunk cleanly
      const [draggableResp] = await Promise.all([
        page.waitForResponse((res) => /Draggable/i.test(res.url()) && res.status() === 200, { timeout: 5000 }),
        page.mouse.move(600, 300),
      ]);
      expect(draggableResp.ok()).toBe(true);

      // Scroll down past Hero 4% threshold (disables drag), then return to top (re-enables drag)
      await page.evaluate(() => window.scrollTo({ top: 500, behavior: "instant" }));
      await expect
        .poll(() => tileDrag.evaluate((el) => getComputedStyle(el).cursor), { timeout: 3000 })
        .toBe("auto");
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));

      // Must be re-enabled (cursor back to "grab" AND real drag moves the tile)
      await expect
        .poll(() => tileDrag.evaluate((el) => getComputedStyle(el).cursor), { timeout: 3000 })
        .toBe("grab");

      const startBox = await tileDrag.boundingBox();
      expect(startBox).not.toBeNull();
      if (startBox) {
        const cx = startBox.x + startBox.width / 2;
        const cy = startBox.y + startBox.height / 2;
        await page.mouse.move(cx, cy);
        await page.mouse.down();
        await page.mouse.move(cx - 80, cy + 60, { steps: 6 });
        const midBox = await tileDrag.boundingBox();
        await page.mouse.up();
        expect(midBox).not.toBeNull();
        if (midBox) {
          const movedDist = Math.hypot(midBox.x - startBox.x, midBox.y - startBox.y);
          expect(movedDist).toBeGreaterThan(25);
        }
      }

      // Move pointer out so Hero rAF settles/stops when idle
      await page.mouse.move(0, 0);
      await page.evaluate(() => {
        document.documentElement.dispatchEvent(new PointerEvent("pointerleave"));
      });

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

  test("viewport width resize preserves downstream ScrollTrigger pin spacers and section alignment", async ({
    browser,
    isMobile,
  }) => {
    const context = await browser.newContext({
      viewport: isMobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      isMobile,
      hasTouch: isMobile,
    });
    const page = await context.newPage();

    await page.goto("/?nointro=1", { waitUntil: "networkidle" });
    await page.waitForTimeout(250);

    if (!isMobile) {
      // Desktop resize: 1440x900 -> 1200x900 triggers Hero rebuild + ScrollTrigger.sort() + refresh()
      await page.setViewportSize({ width: 1200, height: 900 });
      await page.waitForTimeout(450);

      const jumpViaNav = async (href: string) => {
        await page.locator(".nav-shell").hover();
        await expect(page.locator("header.header")).toHaveClass(/\bopen\b/);
        await page.locator(`nav#site-nav a[href="${href}"]`).first().click();
        await page.waitForFunction(
          () =>
            new Promise<boolean>((resolve) => {
              let lastY = window.scrollY;
              let stable = 0;
              const check = () => {
                if (Math.abs(window.scrollY - lastY) < 2) {
                  stable += 1;
                  if (stable >= 4) return resolve(true);
                } else {
                  stable = 0;
                  lastY = window.scrollY;
                }
                requestAnimationFrame(check);
              };
              requestAnimationFrame(check);
            }),
          { timeout: 6000 },
        );
      };

      // Verify #layanan lands near its pin-spacer top (not shifted by 1350px)
      await jumpViaNav("#layanan");
      const layananAlignment = await page.evaluate(() => {
        const el = document.getElementById("layanan")!;
        const spacer = el.closest<HTMLElement>(".pin-spacer") ?? el;
        const spacerTop = spacer.getBoundingClientRect().top + window.scrollY;
        return {
          scrollY: Math.round(window.scrollY),
          spacerTop: Math.round(spacerTop),
          sectionTop: Math.round(el.getBoundingClientRect().top),
        };
      });
      expect(Math.abs(layananAlignment.scrollY - layananAlignment.spacerTop)).toBeLessThanOrEqual(40);
      expect(Math.abs(layananAlignment.sectionTop)).toBeLessThanOrEqual(40);

      // Verify #portofolio lands near its pin-spacer top with slide 1 (ewooth) active — NOT shifted onto #harga
      await jumpViaNav("#portofolio");
      const portoAlignment = await page.evaluate(() => {
        const el = document.getElementById("portofolio")!;
        const spacer = el.closest<HTMLElement>(".pin-spacer") ?? el;
        const spacerTop = spacer.getBoundingClientRect().top + window.scrollY;
        const ewooth = document.querySelector<HTMLElement>('.wslide[data-slug="ewooth"]')!;
        const cocopra = document.querySelector<HTMLElement>('.wslide[data-slug="cocopra"]')!;
        return {
          scrollY: Math.round(window.scrollY),
          spacerTop: Math.round(spacerTop),
          ewoothTop: Math.round(ewooth.getBoundingClientRect().top),
          cocopraTop: Math.round(cocopra.getBoundingClientRect().top),
        };
      });
      expect(Math.abs(portoAlignment.scrollY - portoAlignment.spacerTop)).toBeLessThanOrEqual(40);
      expect(Math.abs(portoAlignment.ewoothTop)).toBeLessThanOrEqual(40);
      expect(portoAlignment.cocopraTop).toBeGreaterThan(200);
    } else {
      // Mobile resize: 390x844 -> 430x844 must keep #proses top aligned to Panel 1 (Brief, index 0), NOT Panel 3
      await page.setViewportSize({ width: 430, height: 844 });
      await page.waitForTimeout(450);

      await page.evaluate(() => {
        const sec = document.getElementById("proses")!;
        const top = sec.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top, behavior: "instant" });
      });
      await page.waitForTimeout(250);

      const activePanelIndex = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("#proses .panel")].findIndex((p) =>
          p.classList.contains("on"),
        ),
      );
      expect(activePanelIndex).toBe(0);
    }

    await context.close();
  });

  test("enforces exact public/_headers Content-Security-Policy with 0 violations on full walk and /404.html", async ({
    browser,
    isMobile,
  }) => {
    const csp = readCspFromHeaders();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");

    const context = await browser.newContext({
      viewport: isMobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile,
      hasTouch: isMobile,
    });
    const page = await context.newPage();

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedResponses: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("response", (res) => {
      if (res.status() >= 400 && !res.url().endsWith("/404.html")) {
        failedResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.addInitScript(() => {
      (window as unknown as { __cspViolations: string[] }).__cspViolations = [];
      document.addEventListener("securitypolicyviolation", (e) => {
        (window as unknown as { __cspViolations: string[] }).__cspViolations.push(
          `${e.effectiveDirective}: ${e.blockedURI}`,
        );
      });
    });

    await page.route("**/*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "content-security-policy": csp,
        },
      });
    });

    // 1. Fresh load with Intro -> unmount
    const mainResp = await page.goto("/", { waitUntil: "networkidle" });
    expect(mainResp?.headers()["content-security-policy"]).toBe(csp);
    await expect(page.locator(".intro")).toHaveCount(0, { timeout: 6000 });

    // 2. Pointer interaction + full scroll walk (exercises variable font, logo eyes, lazy Draggable, WebP assets)
    if (!isMobile) {
      await page.mouse.move(320, 220);
      await page.mouse.move(780, 420);
    }
    await page.evaluate(async () => {
      const max = document.documentElement.scrollHeight;
      for (let y = 0; y <= max; y += 900) {
        window.scrollTo({ top: y, behavior: "instant" });
        await new Promise((r) => setTimeout(r, 40));
      }
    });

    // 3. Services tabs & Redesign slider under live CSP
    await page.evaluate(() => {
      document.getElementById("layanan")?.scrollIntoView({ behavior: "instant" });
    });
    await page.locator("#service-tab-landing").click();
    await page.locator("#service-tab-redesign").click();
    const slider = page.locator('.slayer.redesign [role="slider"]');
    await expect(page.locator(".slayer.redesign")).toBeVisible();
    await expect
      .poll(() =>
        page.locator(".slayer.redesign").evaluate((el) => parseFloat(getComputedStyle(el).opacity)),
      )
      .toBe(1);
    await slider.focus();
    await page.keyboard.press("ArrowRight");

    // 4. Header open & close under live CSP
    if (isMobile) {
      await page.locator(".logo-btn").tap();
      await expect(page.locator("header.header")).toHaveClass(/\bopen\b/);
      await page.locator(".logo-btn").tap();
    } else {
      await page.locator(".nav-shell").hover();
      await expect(page.locator("header.header")).toHaveClass(/\bopen\b/);
      await page.mouse.click(40, 420);
    }

    const indexViolations = await page.evaluate(
      () => (window as unknown as { __cspViolations: string[] }).__cspViolations,
    );
    expect(indexViolations).toEqual([]);

    // 5. /404.html under identical live CSP header
    const notFoundResp = await page.goto("/404.html", { waitUntil: "networkidle" });
    expect(notFoundResp?.headers()["content-security-policy"]).toBe(csp);
    await expect(page.locator("h1")).toContainText("Halaman tidak ditemukan");
    const notFoundViolations = await page.evaluate(
      () => (window as unknown as { __cspViolations: string[] }).__cspViolations,
    );
    expect(notFoundViolations).toEqual([]);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(failedResponses).toEqual([]);

    await context.close();
  });

  test("hover polish regressions: h1 split stability, unclipped tile drag, Contact logo swing, and mobile #portofolio jump", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/?nointro=1", { waitUntil: "networkidle" });

    if (!isMobile) {
      await page.waitForFunction(
        () => document.querySelector(".hero")?.classList.contains("hero-ready"),
        { timeout: 10000 },
      );

      // 1. First pointermove lazy splitChars must NOT snap h1 line width (> 1px)
      const beforeWidths = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".desk-lines .ln")].map((el) => {
          const rng = document.createRange();
          rng.selectNodeContents(el);
          return rng.getBoundingClientRect().width;
        }),
      );
      await page.mouse.move(10, 700);
      await expect
        .poll(() => page.locator(".desk-lines .ch").count(), { timeout: 3000 })
        .toBeGreaterThan(10);
      const afterWidths = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".desk-lines .ln")].map((el) => {
          const rng = document.createRange();
          rng.selectNodeContents(el);
          return rng.getBoundingClientRect().width;
        }),
      );
      beforeWidths.forEach((w, i) => {
        expect(Math.abs(afterWidths[i] - w)).toBeLessThanOrEqual(1);
      });

      // 2. Hero floating tile must have overflow: visible, settle repulsion on hover, and drag unclipped
      const heroTile = page.locator('.tile[data-id="hero"]');
      const tileBox = await heroTile.boundingBox();
      expect(tileBox).not.toBeNull();
      if (tileBox) {
        const cx = tileBox.x + tileBox.width / 2;
        const cy = tileBox.y + tileBox.height / 2;
        await page.mouse.move(cx, cy, { steps: 6 });
        // Ensure Draggable chunk finishes attaching after pointer enters #beranda
        await page.waitForTimeout(450);

        const hoverState = await page.evaluate(() => {
          const tile = document.querySelector<HTMLElement>('.tile[data-id="hero"]')!;
          const drag = tile.querySelector<HTMLElement>(".tile-drag")!;
          const tr = tile.getBoundingClientRect();
          const dr = drag.getBoundingClientRect();
          return {
            tileOverflow: getComputedStyle(tile).overflow,
            dx: Math.abs(dr.left - tr.left),
            dy: Math.abs(dr.top - tr.top),
          };
        });
        expect(hoverState.tileOverflow).toBe("visible");
        expect(hoverState.dx).toBeLessThanOrEqual(2.5);
        expect(hoverState.dy).toBeLessThanOrEqual(2.5);

        await page.mouse.down();
        await page.mouse.move(cx - 120, cy + 40, { steps: 8 });
        const dragDelta = await page.evaluate(() => {
          const tile = document.querySelector<HTMLElement>('.tile[data-id="hero"]')!;
          const drag = tile.querySelector<HTMLElement>(".tile-drag")!;
          const tr = tile.getBoundingClientRect();
          const dr = drag.getBoundingClientRect();
          return {
            tileOverflow: getComputedStyle(tile).overflow,
            moved: Math.hypot(dr.left - tr.left, dr.top - tr.top),
          };
        });
        await page.mouse.up();
        expect(dragDelta.tileOverflow).toBe("visible");
        expect(dragDelta.moved).toBeGreaterThan(75);
      }

      // 3. Contact .contact-logo hover triggers smooth .logo-tag swing
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
      await expect
        .poll(() => page.locator(".contact-logo").evaluate((el) => parseFloat(getComputedStyle(el).opacity)), {
          timeout: 3000,
        })
        .toBeGreaterThan(0.98);
      // Wait for entrance elastic swing to settle before testing hover swing
      await page.waitForTimeout(1200);
      await page.mouse.move(10, 400);
      const logoBox = await page.locator(".contact-logo").boundingBox();
      expect(logoBox).not.toBeNull();
      if (logoBox) {
        const peakPromise = page.evaluate(
          () =>
            new Promise<number>((resolve) => {
              const logo = document.querySelector<HTMLElement>(".contact-logo")!;
              const tag = logo.querySelector<SVGGElement>(".logo-tag")!;
              let maxAbsDeg = 0;
              let start = 0;
              const step = (ts: number) => {
                if (!start) start = ts;
                const m = getComputedStyle(tag).transform.match(/matrix\(([^)]+)\)/);
                if (m) {
                  const [a, b] = m[1].split(",").map(Number);
                  const deg = Math.abs((Math.atan2(b, a) * 180) / Math.PI);
                  if (deg > maxAbsDeg) maxAbsDeg = deg;
                }
                if (ts - start < 500) requestAnimationFrame(step);
                else resolve(maxAbsDeg);
              };
              logo.addEventListener("pointerenter", () => requestAnimationFrame(step), { once: true });
            }),
        );
        await page.mouse.move(logoBox.x + logoBox.width / 2, logoBox.y + logoBox.height / 2, { steps: 4 });
        const peakDeg = await peakPromise;
        expect(peakDeg).toBeGreaterThan(4);
      }
    } else {
      // Mobile 1: Hero "Lihat Portofolio" tap BEFORE any scroll must await deferred GSAP & land directly on #portofolio
      await page.waitForTimeout(300);
      await page.locator('.hero-ctas a[href="#portofolio"]').tap();
      await page.waitForFunction(
        () =>
          new Promise<boolean>((resolve) => {
            let lastY = window.scrollY;
            let stable = 0;
            const check = () => {
              const workTop = Math.abs(document.getElementById("portofolio")!.getBoundingClientRect().top);
              if (Math.abs(window.scrollY - lastY) < 2 && workTop <= 60) {
                stable += 1;
                if (stable >= 4) return resolve(true);
              } else {
                stable = 0;
                lastY = window.scrollY;
              }
              requestAnimationFrame(check);
            };
            requestAnimationFrame(check);
          }),
        { timeout: 8000 },
      );
      const landed = await page.evaluate(() => ({
        hash: window.location.hash,
        workTop: Math.round(document.getElementById("portofolio")!.getBoundingClientRect().top),
      }));
      expect(landed.hash).toBe("#portofolio");
      expect(Math.abs(landed.workTop)).toBeLessThanOrEqual(40);

      // Mobile 2: Touch tap on .popular .btn-plan must NOT leave sticky :hover color leak (@media (hover: hover))
      await page.evaluate(() => {
        document.getElementById("harga")?.scrollIntoView({ behavior: "instant" });
        document
          .querySelector(".popular .btn-plan")
          ?.addEventListener("click", (e) => e.preventDefault(), { once: true });
      });
      await page.waitForTimeout(350);
      const popBtn = page.locator(".popular .btn-plan");
      const bgBefore = await popBtn.evaluate((el) => getComputedStyle(el).backgroundColor);
      await popBtn.tap();
      await page.waitForTimeout(450);
      const bgAfter = await popBtn.evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(bgAfter).toBe(bgBefore);
    }
  });
});
