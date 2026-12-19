import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test.describe("Accessibility (WCAG 2.2 AA & Structural Semantics)", () => {
  test("passes axe-core WCAG 2.0/2.1/2.2 A & AA with 0 violations (menu closed & open) and valid landmarks/headings", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/?nointro=1", { waitUntil: "networkidle" });
    await page.waitForTimeout(300);

    // 1. Structural DOM & landmark assertions
    const structure = await page.evaluate(() => {
      const idCounts: Record<string, number> = {};
      document.querySelectorAll("[id]").forEach((el) => {
        idCounts[el.id] = (idCounts[el.id] || 0) + 1;
      });
      const duplicateIds = Object.entries(idCounts).filter(([, c]) => c > 1);

      const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((h) => ({
        level: Number(h.tagName.slice(1)),
        text: h.getAttribute("aria-label") || h.textContent?.trim() || "",
      }));

      const navCount = document.querySelectorAll("nav").length;
      const footer = document.querySelector("footer");
      const footerInsideMain = footer ? Boolean(footer.closest("main")) : true;
      const orphanedLabels = [...document.querySelectorAll("label")].filter((l) => !l.control).length;

      return {
        duplicateIds,
        headings,
        navCount,
        hasFooter: Boolean(footer),
        footerInsideMain,
        orphanedLabels,
      };
    });

    expect(structure.duplicateIds, "Duplicate DOM IDs found").toEqual([]);
    expect(structure.navCount, "Expected single <nav> landmark").toBe(1);
    expect(structure.hasFooter).toBe(true);
    expect(structure.footerInsideMain, "<footer> must be top-level outside <main>").toBe(false);
    expect(structure.orphanedLabels, "Orphaned <label> elements found").toBe(0);

    // Exactly one h1 and no skipped heading levels (never jump e.g. h1 -> h3)
    const h1Count = structure.headings.filter((h) => h.level === 1).length;
    expect(h1Count).toBe(1);
    expect(structure.headings[0].level).toBe(1);
    for (let i = 1; i < structure.headings.length; i += 1) {
      const prev = structure.headings[i - 1].level;
      const curr = structure.headings[i].level;
      expect(
        curr - prev,
        `Skipped heading level: h${prev} ("${structure.headings[i - 1].text}") -> h${curr} ("${structure.headings[i].text}")`,
      ).toBeLessThanOrEqual(1);
    }

    // 2. axe-core scan with menu CLOSED
    const closedResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(
      closedResults.violations,
      `axe violations (closed menu): ${JSON.stringify(
        closedResults.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.html) })),
        null,
        2,
      )}`,
    ).toEqual([]);

    // 3. Open navigation menu and re-run axe-core scan
    if (isMobile) {
      await page.locator(".logo-btn").tap();
    } else {
      await page.locator(".nav-shell").hover();
    }
    await expect(page.locator("header.header")).toHaveClass(/\bopen\b/);
    await page.waitForTimeout(450);

    const openResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(
      openResults.violations,
      `axe violations (open menu): ${JSON.stringify(
        openResults.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.html) })),
        null,
        2,
      )}`,
    ).toEqual([]);
  });

  test("passes axe-core WCAG 2.0/2.1/2.2 A & AA with 0 violations under prefers-reduced-motion: reduce", async ({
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

    await page.goto("/", { waitUntil: "networkidle" });
    await page.waitForTimeout(300);

    const rmResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(
      rmResults.violations,
      `axe violations (reduced motion): ${JSON.stringify(
        rmResults.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.html) })),
        null,
        2,
      )}`,
    ).toEqual([]);

    await context.close();
  });

  test("branded /404.html passes axe-core WCAG 2.0/2.1/2.2 A & AA with 0 violations", async ({ page }) => {
    await page.goto("/404.html", { waitUntil: "networkidle" });

    await expect(page.locator("html")).toHaveAttribute("lang", "id");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toContainText("Halaman tidak ditemukan");
    await expect(page.locator('a[href="/"]')).toContainText("Kembali ke Beranda");

    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(
      results.violations,
      `axe violations (/404.html): ${JSON.stringify(
        results.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.html) })),
        null,
        2,
      )}`,
    ).toEqual([]);
  });
});
