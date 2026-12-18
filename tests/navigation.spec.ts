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

    // Tab order inside open menu follows DOM order: Beranda -> Layanan -> Portofolio -> Harga -> Kontak -> Mulai
    await logoBtn.focus();
    const expectedOrder = ["Beranda", "Layanan", "Portofolio", "Harga", "Kontak", "Mulai"];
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
      // On desktop, wait >350ms past hover-open guard so explicit 2nd click closes cleanly
      await logoBtn.click();
      await expect(header).toHaveClass(/\bopen\b/);
      await page.waitForTimeout(400);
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
});
