import { expect, test } from "@playwright/test";

const CONSULTATION_WA =
  "https://wa.me/62881080664997?text=Halo%20Ewooth%20Studio%2C%20saya%20ingin%20konsultasi%20tentang%20website.";

const PACKAGE_EXPECTATIONS = [
  {
    name: "Landing Page",
    price: "Rp 800rb",
    cta: "Pilih Landing Page",
    popular: false,
    expectedMsg:
      "Halo Ewooth Studio, saya tertarik dengan paket Landing Page (Rp 800rb). Boleh konsultasi tentang kebutuhan website saya?",
  },
  {
    name: "Company Profile",
    price: "Rp 1jt",
    cta: "Pilih Company Profile",
    popular: true,
    expectedMsg:
      "Halo Ewooth Studio, saya tertarik dengan paket Company Profile (Rp 1jt). Boleh konsultasi tentang kebutuhan website saya?",
  },
  {
    name: "Redesign Halaman",
    price: "Rp 800rb",
    cta: "Pilih Redesign Halaman",
    popular: false,
    expectedMsg:
      "Halo Ewooth Studio, saya tertarik dengan paket Redesign Halaman (Rp 800rb). Boleh konsultasi tentang kebutuhan website saya?",
  },
] as const;

const PORTFOLIO_EXPECTATIONS = [
  { slug: "ewooth", name: "Ewooth Studio", href: "https://ewoot.my.id/", cta: "Buka Ewooth Studio", konsep: false },
  {
    slug: "pull",
    name: "PULL",
    href: "https://pull-landing-page.vercel.app/",
    cta: "Buka PULL",
    konsep: false,
  },
  {
    slug: "cocopra",
    name: "Cocopra",
    href: "https://cocopra-id.vercel.app/",
    cta: "Buka Cocopra",
    konsep: true,
  },
] as const;

test.describe("Business & Brand Invariants", () => {
  test("all 10 sections, copy, pricing, verbatim CTA destinations, external link security, fonts & WebP assets are intact", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedResponses: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("response", (res) => {
      if (res.status() >= 400) failedResponses.push(`${res.status()} ${res.url()}`);
    });

    // Fresh load (including Intro) to verify all 10 sections including Intro
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".intro")).toBeVisible();
    await expect(page.locator(".intro")).toHaveCount(0, { timeout: 6000 });
    await page.waitForLoadState("networkidle");

    // Verify all section landmarks exist
    for (const selector of [
      "header.header",
      "section#beranda",
      "section#perangkat",
      "section#proses",
      "section#dukungan",
      "section#layanan",
      "section#harga",
      "section#portofolio",
      "section#kontak",
      "footer.footer",
    ]) {
      await expect(page.locator(selector)).toHaveCount(1);
    }

    // Core headlines & copy invariants
    await expect(page.locator("h1")).toHaveAttribute("aria-label", "Wujudkan website impian untuk bisnismu.");
    await expect(page.locator(".hero-body")).toContainText("Pengerjaan 7–14 hari kerja.");
    await expect(page.locator("#perangkat h2")).toContainText("Tampilan rapi");
    await expect(page.locator("#proses h2")).toContainText("Progres jelas");
    await expect(page.locator("#dukungan h2")).toContainText("Dukungan");
    await expect(page.locator("#layanan h2")).toContainText("Solusi website");
    await expect(page.locator("#harga h2")).toContainText("Pilih paket yang pas");
    await expect(page.locator("#harga .price-head p")).toHaveText(
      "Harga sekali bayar, ditulis dari awal supaya tidak ada biaya tersembunyi.",
    );
    await expect(page.locator("#portofolio h2")).toHaveText("Hasil karya kami.");
    await expect(page.locator("#kontak h2")).toContainText("Ceritakan kebutuhan");
    await expect(page.locator("footer.footer")).toContainText("© 2026 Ewooth Studio. Hak cipta dilindungi.");

    // Hero CTAs
    const heroWa = page.locator(".hero-ctas a.btn-primary");
    await expect(heroWa).toHaveAttribute("href", CONSULTATION_WA);
    await expect(heroWa).toContainText("Konsultasi Gratis");
    await expect(page.locator(".hero-ctas a.btn-ghost")).toHaveAttribute("href", "#portofolio");

    // Pricing cards: exact prices, badge, and individual package-specific WhatsApp URLs
    const cards = page.locator("#harga article.hanger");
    await expect(cards).toHaveCount(3);
    for (let i = 0; i < PACKAGE_EXPECTATIONS.length; i += 1) {
      const pkg = PACKAGE_EXPECTATIONS[i];
      const card = cards.nth(i);
      await expect(card.locator("h3")).toHaveText(pkg.name);
      await expect(card.locator(".price")).toHaveText(pkg.price);
      if (pkg.popular) {
        await expect(card.locator(".badge")).toHaveText("Paling diminati");
      } else {
        await expect(card.locator(".badge")).toHaveCount(0);
      }
      const btn = card.locator("a.btn-plan");
      await expect(btn).toContainText(pkg.cta);
      const href = await btn.getAttribute("href");
      expect(href).toBe(`https://wa.me/62881080664997?text=${encodeURIComponent(pkg.expectedMsg)}`);
    }

    // Portfolio projects: exact verbatim destinations & Konsep badge
    for (const proj of PORTFOLIO_EXPECTATIONS) {
      const slide = page.locator(`.wslide[data-slug="${proj.slug}"]`);
      await expect(slide.locator("h3")).toHaveText(proj.name);
      const link = slide.locator("a.work-cta");
      await expect(link).toHaveAttribute("href", proj.href);
      await expect(link).toContainText(proj.cta);
      if (proj.konsep) {
        await expect(slide.locator(".konsep")).toHaveText("Konsep");
      } else {
        await expect(slide.locator(".konsep")).toHaveCount(0);
      }
    }

    // Contact CTAs: WhatsApp, Email, Instagram
    await expect(page.locator("#kontak a.cta-wa")).toHaveAttribute("href", CONSULTATION_WA);
    await expect(page.locator('#kontak .contact-ctas a[href^="mailto:"]')).toHaveAttribute(
      "href",
      "mailto:ewoothstudio@gmail.com",
    );
    await expect(page.locator('#kontak .contact-list a[href^="mailto:"]')).toHaveAttribute(
      "href",
      "mailto:ewoothstudio@gmail.com",
    );
    await expect(page.locator('#kontak .contact-list a[href^="https://wa.me/"]')).toHaveAttribute(
      "href",
      CONSULTATION_WA,
    );
    await expect(page.locator('#kontak .contact-list a[href*="instagram.com"]')).toHaveAttribute(
      "href",
      "https://instagram.com/ewoothstudio",
    );

    // Every target="_blank" link must have rel="noopener noreferrer" + sr-only new-tab hint
    const blankLinks = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]')].map((a) => ({
        href: a.getAttribute("href"),
        rel: a.getAttribute("rel"),
        srHint: a.querySelector(".sr-only")?.textContent?.trim() ?? null,
      })),
    );
    expect(blankLinks.length).toBeGreaterThanOrEqual(9);
    for (const link of blankLinks) {
      expect(link.rel, `Missing rel on ${link.href}`).toBe("noopener noreferrer");
      expect(link.srHint, `Missing sr-only new-tab hint on ${link.href}`).toContain("buka di tab baru");
    }

    // Scroll through page so all lazy images decode & load
    await page.evaluate(async () => {
      const total = document.documentElement.scrollHeight;
      for (let y = 0; y <= total; y += 600) {
        window.scrollTo({ top: y, behavior: "instant" });
        await new Promise((r) => setTimeout(r, 40));
      }
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    await page.waitForTimeout(400);

    // Font loaded check
    const loadedFonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts]
        .filter((f) => f.status === "loaded")
        .map((f) => f.family.replace(/^["']|["']$/g, ""));
    });
    expect(loadedFonts).toContain("Plus Jakarta Sans");

    // All rendered images decoded (naturalWidth > 0) AND <picture> images serve WebP in Chromium
    // Note: browsers intentionally skip fetching loading="lazy" images inside display:none containers
    // (such as .crop/.screen-off on mobile).
    const imageChecks = await page.evaluate(async () => {
      const isRendered = (el: HTMLElement) => {
        let cur: HTMLElement | null = el;
        while (cur) {
          if (getComputedStyle(cur).display === "none") return false;
          cur = cur.parentElement;
        }
        return true;
      };
      const imgs = [...document.querySelectorAll<HTMLImageElement>("img")].filter(isRendered);
      await Promise.all(
        imgs.map(
          (img) =>
            img.complete
              ? Promise.resolve()
              : new Promise<void>((resolve) => {
                  img.addEventListener("load", () => resolve(), { once: true });
                  img.addEventListener("error", () => resolve(), { once: true });
                }),
        ),
      );
      return imgs.map((img) => ({
        src: img.getAttribute("src"),
        currentSrc: img.currentSrc,
        inPicture: !!img.closest("picture"),
        complete: img.complete,
        naturalWidth: img.naturalWidth,
      }));
    });
    expect(imageChecks.length).toBeGreaterThanOrEqual(5);
    for (const img of imageChecks) {
      expect(img.complete && img.naturalWidth > 0, `Broken image: ${img.src}`).toBe(true);
      if (img.inPicture) {
        expect(img.currentSrc, `Expected WebP for ${img.src}`).toMatch(/\.webp$/);
      }
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(failedResponses).toEqual([]);
  });
});
