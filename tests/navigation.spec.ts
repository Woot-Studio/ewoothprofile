import { expect, test } from "@playwright/test";

test.describe("Navigation & Header Interactions", () => {
  test("skip link jumps to #main-content and closed nav links are not focusable", async ({ page }) => {
    await page.goto("/?nointro=1", { waitUntil: "networkidle" });

    const header = page.locator("header.header");
    await expect(header).not.toHaveClass(/\bopen\b/);

    // Closed wing containers must be inert and aria-hidden
    const wings = page.locator(".header .wing");
    await expect(wings).toHaveCount(2);
    for (let i = 0; i < 2; i += 1) {
      await expect(wings.nth(i)).toHaveAttribute("aria-hidden", "true");
      expect(await wings.nth(i).evaluate((el) => (el as HTMLElement).inert)).toBe(true);
    }

    // First Tab lands on skip link, second Tab lands directly on .logo-btn (skipping closed links)
    await page.keyboard.press("Tab");
    await expect(page.locator("a.skip")).toBeFocused();
    await expect(page.locator("a.skip")).toHaveAttribute("href", "#main-content");

    await page.keyboard.press("Tab");
    await expect(page.locator(".logo-btn")).toBeFocused();

    // Activating skip link moves focus to #main-content
    await page.locator("a.skip").focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });

  test("logo button opens on 1st click/tap, toggles closed on 2nd, and supports Escape with focus restore", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/?nointro=1", { waitUntil: "networkidle" });

    const header = page.locator("header.header");
    const logoBtn = page.locator(".logo-btn");

    await expect(header).not.toHaveClass(/\bopen\b/);
    await expect(logoBtn).toHaveAttribute("aria-expanded", "false");

    // 1st click/tap opens the menu reliably
    if (isMobile) {
      await logoBtn.tap();
    } else {
      await logoBtn.click();
    }
    await expect(header).toHaveClass(/\bopen\b/);
    await expect(logoBtn).toHaveAttribute("aria-expanded", "true");

    // On mobile, verify scroll lock and inert background
    if (isMobile) {
      const lockState = await page.evaluate(() => ({
        bodyOverflow: document.body.style.overflow,
        mainInert: document.querySelector<HTMLElement>("main")?.inert,
        footerInert: document.querySelector<HTMLElement>("footer")?.inert,
      }));
      expect(lockState).toEqual({
        bodyOverflow: "hidden",
        mainInert: true,
        footerInert: true,
      });
    }

    // Tab order inside open menu matches actual page structure: Beranda -> Layanan -> Harga -> Portofolio -> Kontak -> Mulai
    await logoBtn.focus();
    const expectedOrder = ["Beranda", "Layanan", "Harga", "Portofolio", "Kontak", "Mulai"];
    for (const label of expectedOrder) {
      await page.keyboard.press("Tab");
      const focusedText = await page.evaluate(() => document.activeElement?.textContent?.trim());
      expect(focusedText).toBe(label);
    }

    // Escape closes menu AND restores focus to .logo-btn
    await page.keyboard.press("Escape");
    await expect(header).not.toHaveClass(/\bopen\b/);
    await expect(logoBtn).toHaveAttribute("aria-expanded", "false");
    await expect(logoBtn).toBeFocused();

    if (isMobile) {
      const unlockedState = await page.evaluate(() => ({
        bodyOverflow: document.body.style.overflow,
        mainInert: document.querySelector<HTMLElement>("main")?.inert,
        footerInert: document.querySelector<HTMLElement>("footer")?.inert,
      }));
      expect(unlockedState).toEqual({
        bodyOverflow: "",
        mainInert: false,
        footerInert: false,
      });
    }

    // Re-open and close on 2nd click/tap
    if (isMobile) {
      await logoBtn.tap();
      await expect(header).toHaveClass(/\bopen\b/);
      await logoBtn.tap();
      await expect(header).not.toHaveClass(/\bopen\b/);
    } else {
      // On desktop, explicit 1st click after Escape opens and immediate 2nd click toggles closed
      await logoBtn.click();
      await expect(header).toHaveClass(/\bopen\b/);
      await logoBtn.click();
      await expect(header).not.toHaveClass(/\bopen\b/);
    }
  });

  test("dismisses via mobile scrim or desktop outside click & hover", async ({ page, isMobile }) => {
    await page.goto("/?nointro=1", { waitUntil: "networkidle" });

    const header = page.locator("header.header");
    const logoBtn = page.locator(".logo-btn");

    if (isMobile) {
      await logoBtn.tap();
      await expect(header).toHaveClass(/\bopen\b/);

      // Tap scrim area near bottom of screen
      await page.locator(".scrim").click({ position: { x: 20, y: 760 } });
      await expect(header).not.toHaveClass(/\bopen\b/);

      const unlocked = await page.evaluate(() => ({
        bodyOverflow: document.body.style.overflow,
        mainInert: document.querySelector<HTMLElement>("main")?.inert,
      }));
      expect(unlocked).toEqual({ bodyOverflow: "", mainInert: false });
    } else {
      // Hover nav-shell opens desktop menu
      await page.locator(".nav-shell").hover();
      await expect(header).toHaveClass(/\bopen\b/);

      // Clicking outside header closes menu immediately
      await page.mouse.click(40, 420);
      await expect(header).not.toHaveClass(/\bopen\b/);
    }
  });

  test("anchor navigation from #kontak back up lands at section pin start with visible content", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/?nointro=1", { waitUntil: "networkidle" });

    const openNavAndClick = async (href: string) => {
      const header = page.locator("header.header");
      if (isMobile) {
        if (!(await header.evaluate((el) => el.classList.contains("open")))) {
          await page.locator(".logo-btn").tap();
        }
      } else {
        await page.locator(".nav-shell").hover();
      }
      await expect(header).toHaveClass(/\bopen\b/);
      await page.locator(`nav#site-nav a[href="${href}"]`).first().click();
      // Wait for smooth scroll to settle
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

    // Start at #kontak (bottom of page)
    await page.evaluate(() => {
      document.getElementById("kontak")?.scrollIntoView({ behavior: "instant" });
    });
    await page.waitForTimeout(300);

    // 1. Jump back up to #beranda — must land at top (y <= 5) with visible Hero CTAs
    await openNavAndClick("#beranda");
    const berandaState = await page.evaluate(() => {
      const ctas = document.querySelector<HTMLElement>(".hero-ctas");
      return {
        scrollY: Math.round(window.scrollY),
        hash: window.location.hash,
        ctasOpacity: ctas ? parseFloat(getComputedStyle(ctas).opacity) : 0,
        ctasVisibility: ctas ? getComputedStyle(ctas).visibility : "hidden",
      };
    });
    expect(berandaState.scrollY).toBeLessThanOrEqual(5);
    expect(berandaState.hash).toBe("#beranda");
    expect(berandaState.ctasOpacity).toBeGreaterThan(0.9);
    expect(berandaState.ctasVisibility).toBe("visible");

    // Return to #kontak and jump back up to #portofolio — must land on slide 1 (ewooth), NOT slide 3 (cocopra)
    await page.evaluate(() => {
      document.getElementById("kontak")?.scrollIntoView({ behavior: "instant" });
    });
    await page.waitForTimeout(250);

    await openNavAndClick("#portofolio");
    const portoState = await page.evaluate(() => {
      const ewooth = document.querySelector<HTMLElement>('.wslide[data-slug="ewooth"]');
      const cocopra = document.querySelector<HTMLElement>('.wslide[data-slug="cocopra"]');
      return {
        hash: window.location.hash,
        ewoothTop: ewooth ? Math.round(ewooth.getBoundingClientRect().top) : 9999,
        cocopraTop: cocopra ? Math.round(cocopra.getBoundingClientRect().top) : -9999,
      };
    });
    expect(portoState.hash).toBe("#portofolio");
    expect(Math.abs(portoState.ewoothTop)).toBeLessThanOrEqual(40);
    expect(portoState.cocopraTop).toBeGreaterThan(200);

    // Jump from #kontak back up to #layanan
    await page.evaluate(() => {
      document.getElementById("kontak")?.scrollIntoView({ behavior: "instant" });
    });
    await page.waitForTimeout(250);
    await openNavAndClick("#layanan");
    const layananTop = await page.evaluate(() =>
      Math.round(document.getElementById("layanan")!.getBoundingClientRect().top),
    );
    expect(Math.abs(layananTop)).toBeLessThanOrEqual(40);

    // Jump from #kontak back up to #harga
    await page.evaluate(() => {
      document.getElementById("kontak")?.scrollIntoView({ behavior: "instant" });
    });
    await page.waitForTimeout(250);
    await openNavAndClick("#harga");
    const hargaTop = await page.evaluate(() =>
      Math.round(document.getElementById("harga")!.getBoundingClientRect().top),
    );
    expect(Math.abs(hargaTop)).toBeLessThanOrEqual(40);
  });

  test("navbar order matches page structure, logo stays centered, mobile solid bar stays 84px, and scroll-sync is monotonic", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/?nointro=1", { waitUntil: "networkidle" });
    if (!isMobile) {
      await page.waitForFunction(
        () => document.querySelector(".hero")?.classList.contains("hero-ready"),
        { timeout: 10000 },
      );
    } else {
      // Trigger deferred mobile GSAP so pin-spacers exist before checking vertical order & scroll sync
      await page.touchscreen.tap(20, 20);
      await page.waitForFunction(
        () => document.querySelector<HTMLElement>(".hero .tile")?.style.position === "absolute",
        { timeout: 10000 },
      );
    }
    await page.waitForTimeout(200);

    // 1. Logo center offset <= 1px when CLOSED
    const closedOffset = await page.evaluate(() => {
      const r = document.querySelector<HTMLElement>(".logo-btn")!.getBoundingClientRect();
      return Math.abs(r.left + r.width / 2 - window.innerWidth / 2);
    });
    expect(closedOffset).toBeLessThanOrEqual(1);

    // Open menu and check logo center offset <= 1px AND structural link order (DOM + visual)
    if (isMobile) {
      await page.locator(".logo-btn").tap();
    } else {
      await page.locator(".logo-btn").click();
    }
    await expect(page.locator("header.header")).toHaveClass(/\bopen\b/);
    await page.waitForTimeout(450);

    const openCheck = await page.evaluate((mobile) => {
      const logoR = document.querySelector<HTMLElement>(".logo-btn")!.getBoundingClientRect();
      const logoOffset = Math.abs(logoR.left + logoR.width / 2 - window.innerWidth / 2);

      const sectionLinks = [...document.querySelectorAll<HTMLAnchorElement>("nav#site-nav a.nav-item:not(.mulai)")];
      const domHrefs = sectionLinks.map((a) => a.getAttribute("href"));
      const visualHrefs = [...sectionLinks]
        .sort((a, b) => {
          const ra = a.getBoundingClientRect();
          const rb = b.getBoundingClientRect();
          return mobile ? ra.top - rb.top : ra.left - rb.left;
        })
        .map((a) => a.getAttribute("href"));

      const sectionTops = ["#beranda", "#layanan", "#harga", "#portofolio", "#kontak"].map((sel) => {
        const el = document.querySelector<HTMLElement>(sel)!;
        const container = el.closest<HTMLElement>(".pin-spacer") ?? el;
        return Math.round(container.getBoundingClientRect().top + window.scrollY);
      });

      return { logoOffset, domHrefs, visualHrefs, sectionTops };
    }, isMobile);

    expect(openCheck.logoOffset).toBeLessThanOrEqual(1);
    const expectedHrefs = ["#beranda", "#layanan", "#harga", "#portofolio", "#kontak"];
    expect(openCheck.domHrefs).toEqual(expectedHrefs);
    expect(openCheck.visualHrefs).toEqual(expectedHrefs);
    for (let i = 1; i < openCheck.sectionTops.length; i += 1) {
      expect(
        openCheck.sectionTops[i],
        `Section ${expectedHrefs[i]} must sit below ${expectedHrefs[i - 1]}`,
      ).toBeGreaterThan(openCheck.sectionTops[i - 1]);
    }

    // Close menu before scroll-sync check
    await page.keyboard.press("Escape");
    await expect(page.locator("header.header")).not.toHaveClass(/\bopen\b/);

    // 2. At y = 0 and mid-Hero (before hero bottom <= 84px), .header.solid must be false & active === #beranda
    const heroMidY = await page.evaluate(() => {
      const hero = document.getElementById("beranda")!;
      const container = hero.closest<HTMLElement>(".pin-spacer") ?? hero;
      return Math.max(0, Math.round(container.offsetHeight - window.innerHeight - 200));
    });
    if (heroMidY > 100) {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), heroMidY);
      await page.waitForTimeout(120);
      const midHeroState = await page.evaluate(() => ({
        solid: document.querySelector("header.header")!.classList.contains("solid"),
        active: document.querySelector("nav#site-nav a.nav-item.on")?.getAttribute("href"),
      }));
      expect(midHeroState.solid).toBe(false);
      expect(midHeroState.active).toBe("#beranda");
    }

    // 3. Monotonic active progression across #beranda -> #layanan -> #harga -> #portofolio -> #kontak + .solid after Hero
    for (const href of expectedHrefs) {
      const targetY = await page.evaluate((sel) => {
        if (sel === "#beranda") return 0;
        const el = document.querySelector<HTMLElement>(sel)!;
        const container = el.closest<HTMLElement>(".pin-spacer") ?? el;
        return Math.round(container.getBoundingClientRect().top + window.scrollY + 20);
      }, href);
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), targetY);
      await expect
        .poll(
          () =>
            page.evaluate(() => ({
              active: document.querySelector("nav#site-nav a.nav-item.on")?.getAttribute("href"),
              ariaCurrent: document
                .querySelector('nav#site-nav a[aria-current="location"]')
                ?.getAttribute("href"),
              solid: document.querySelector("header.header")!.classList.contains("solid"),
            })),
          { timeout: 3000 },
        )
        .toEqual({
          active: href,
          ariaCurrent: href,
          solid: href !== "#beranda",
        });

      // On mobile at #harga (solid=true), opening dropdown must keep .header.solid::before capped at 84px
      if (isMobile && href === "#harga") {
        await page.locator(".logo-btn").tap();
        await expect(page.locator("header.header")).toHaveClass(/\bopen\b/);
        await page.waitForTimeout(450);
        const solidBeforeH = await page.evaluate(() =>
          parseFloat(getComputedStyle(document.querySelector("header.header")!, "::before").height),
        );
        expect(solidBeforeH).toBe(84);
        await page.locator(".logo-btn").tap();
        await expect(page.locator("header.header")).not.toHaveClass(/\bopen\b/);
      }
    }

    // 4. Reset cleanly back to top
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect
      .poll(() =>
        page.evaluate(() => ({
          solid: document.querySelector("header.header")!.classList.contains("solid"),
          active: document.querySelector("nav#site-nav a.nav-item.on")?.getAttribute("href"),
        })),
      )
      .toEqual({ solid: false, active: "#beranda" });
  });

  test("smart scroll-up headroom ignores small rewinds, opens on deliberate desktop scroll-up, and auto-closes unless hovered", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/?nointro=1", { waitUntil: "networkidle" });
    if (!isMobile) {
      await page.waitForFunction(
        () => document.querySelector(".hero")?.classList.contains("hero-ready"),
        { timeout: 10000 },
      );
      await page.mouse.move(20, 420);
    }

    const header = page.locator("header.header");

    // Scroll down to mid-page so upward scrolls have room and menu starts closed
    await page.evaluate(() => window.scrollTo({ top: 3000, behavior: "instant" }));
    await page.waitForTimeout(150);
    await expect(header).not.toHaveClass(/\bopen\b/);

    if (isMobile) {
      // Mobile navbar must remain closed on upward scroll
      await page.evaluate(() => window.scrollTo({ top: 2500, behavior: "instant" }));
      await page.waitForTimeout(250);
      await expect(header).not.toHaveClass(/\bopen\b/);
      return;
    }

    // 1. Small upward rewind (~60px < 140px threshold) keeps desktop navbar CLOSED
    await page.evaluate(() => window.scrollTo({ top: 2940, behavior: "instant" }));
    await page.waitForTimeout(200);
    await expect(header).not.toHaveClass(/\bopen\b/);

    // 2. Deliberate upward scroll (>= 180px total) opens desktop navbar automatically
    await page.evaluate(() => window.scrollTo({ top: 2740, behavior: "instant" }));
    await expect(header).toHaveClass(/\bopen\b/);

    // 3. With pointer outside header, smart timer (~2600ms) auto-closes cleanly
    await expect(header).not.toHaveClass(/\bopen\b/, { timeout: 4500 });

    // 4. Deliberate upward scroll again -> hover inside nav keeps it open past 2600ms -> leave closes cleanly
    await page.evaluate(() => window.scrollTo({ top: 2520, behavior: "instant" }));
    await expect(header).toHaveClass(/\bopen\b/);
    await page.locator(".nav-shell").hover();
    await page.waitForTimeout(2900);
    await expect(header).toHaveClass(/\bopen\b/);

    await page.mouse.move(20, 420);
    await expect(header).not.toHaveClass(/\bopen\b/, { timeout: 2500 });
  });
});
