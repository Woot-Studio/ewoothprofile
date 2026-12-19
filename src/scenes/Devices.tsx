import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "../gsap-setup";
import { scheduleBelowFold } from "../scheduleScene";
import { registerShot } from "../shots";

const DESKTOP = [
  { w: 270, h: 548, r: 40, cols: "1", base: 0, stand: 0, label: "390 px" },
  { w: 460, h: 600, r: 28, cols: "2", base: 0, stand: 0, label: "820 px" },
  { w: 860, h: 500, r: 16, cols: "3", base: 1, stand: 0, label: "1280 px" },
  { w: 1000, h: 548, r: 12, cols: "3", base: 0, stand: 1, label: "1920 px" },
] as const;

const MOBILE = [
  { w: 342, h: 560, r: 36, cols: "1", base: 0, stand: 0, label: "390 px" },
  { w: 342, h: 460, r: 26, cols: "2", base: 0, stand: 0, label: "820 px" },
  { w: 342, h: 214, r: 14, cols: "3", base: 1, stand: 0, label: "1280 px" },
] as const;

function fitDesktop(s: (typeof DESKTOP)[number]) {
  const maxW = Math.min(window.innerWidth - 96, 1040);
  const maxH = Math.max(280, window.innerHeight - 300);
  const k = Math.min(1, maxW / 1000, maxH / 640);
  return { ...s, w: Math.round(s.w * k), h: Math.round(s.h * k) };
}

function fitMobile(s: (typeof MOBILE)[number]) {
  const maxW = Math.min(342, window.innerWidth - 28);
  const maxH = Math.max(360, window.innerHeight - 250);
  const k = Math.min(1, maxW / s.w, maxH / s.h);
  const w = Math.round(s.w * k);
  const h = Math.round(s.h * k);
  const r = Math.min(Math.round(s.r * k), Math.round(Math.min(w, h) * 0.12));
  return { ...s, w, h, r };
}

export function Devices() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = root.current;
    if (!section) return;

    const frame = section.querySelector<HTMLElement>(".device-frame");
    const col = section.querySelector<HTMLElement>(".device-col");
    const base = section.querySelector<HTMLElement>(".device-base");
    const stand = section.querySelector<HTMLElement>(".device-stand");
    const label = section.querySelector<HTMLElement>(".device-width");
    const dots = [...section.querySelectorAll<HTMLElement>(".device-steps i")];
    if (!frame || !col || !base || !stand || !label) return;

    return scheduleBelowFold(0, () => {
      const mm = gsap.matchMedia();

    mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      let current = -1;
      let resizeTimer = 0;

      const apply = (index: number, force = false) => {
        const clamped = Math.max(0, Math.min(DESKTOP.length - 1, index));
        if (clamped === current && !force) return;
        current = clamped;
        const s = fitDesktop(DESKTOP[clamped]);
        gsap.set(col, { width: s.w });
        gsap.set(frame, { width: s.w, height: s.h, borderRadius: s.r });
        gsap.set(base, { scaleX: s.base, autoAlpha: s.base });
        gsap.set(stand, { scaleY: s.stand, autoAlpha: s.stand });
        frame.dataset.cols = s.cols;
        label.textContent = s.label;
        dots.forEach((d, i) => d.classList.toggle("on", i === clamped));
      };

      apply(0, true);

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "+=240%",
          pin: true,
          scrub: 1,
          refreshPriority: 6,
          onLeave: () => {
            apply(3);
          },
          onUpdate: (self) => {
            const idx = Math.min(DESKTOP.length - 1, Math.floor(self.progress * 3.999));
            apply(idx);
          },
          onRefresh: () => {
            apply(Math.max(0, current), true);
          },
        },
      });
      tl.to({}, { duration: 1 });

      const onResize = () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          apply(Math.max(0, current), true);
        }, 120);
      };
      window.addEventListener("resize", onResize, { passive: true });

      const unregisterShot = registerShot("s3", () => {
        apply(3, true);
        const st = tl.scrollTrigger;
        if (st) window.scrollTo(0, st.end);
      });

      return () => {
        unregisterShot();
        window.clearTimeout(resizeTimer);
        window.removeEventListener("resize", onResize);
        gsap.killTweensOf([col, frame, base, stand]);
        frame.dataset.cols = "1";
        label.textContent = DESKTOP[0].label;
        dots.forEach((d, i) => d.classList.toggle("on", i === 0));
      };
    });

    mm.add("(max-width: 767px) and (prefers-reduced-motion: no-preference)", () => {
      let current = 0;
      let showcase: gsap.core.Timeline | null = null;
      let inView = false;
      let played = false;
      let lastWidth = window.innerWidth;
      let resizeTimer = 0;

      const apply = (index: number, animate = false) => {
        const clamped = Math.max(0, Math.min(MOBILE.length - 1, index));
        current = clamped;
        const s = fitMobile(MOBILE[clamped]);
        if (animate) {
          gsap.to(col, { width: s.w, duration: 0.65, ease: "expo.inOut", overwrite: "auto" });
          gsap.to(frame, { width: s.w, height: s.h, borderRadius: s.r, duration: 0.65, ease: "expo.inOut", overwrite: "auto" });
          gsap.to(base, {
            height: s.base ? 16 : 0,
            scaleX: 1,
            autoAlpha: s.base,
            duration: 0.4,
            ease: "power3.out",
            overwrite: "auto",
          });
          gsap.to(stand, { scaleY: 0, autoAlpha: 0, duration: 0.2, overwrite: "auto" });
        } else {
          gsap.set(col, { width: s.w });
          gsap.set(frame, { width: s.w, height: s.h, borderRadius: s.r });
          gsap.set(base, { height: s.base ? 16 : 0, scaleX: 1, autoAlpha: s.base });
          gsap.set(stand, { scaleY: 0, autoAlpha: 0 });
        }
        frame.dataset.cols = s.cols;
        label.textContent = s.label;
        dots.forEach((d, i) => d.classList.toggle("on", i === clamped));
      };

      apply(0, false);

      // Finite single showcase cycle (< 5s total, WCAG 2.2.2 compliant; settles at 1280 px).
      const startShowcase = () => {
        if (played) return;
        if (showcase) {
          showcase.resume();
          return;
        }
        showcase = gsap.timeline({
          onComplete: () => {
            played = true;
          },
        });
        showcase.to({}, { duration: 1.2 });
        showcase.call(() => apply(1, true));
        showcase.to({}, { duration: 1.6 });
        showcase.call(() => apply(2, true));
        showcase.to({}, { duration: 0.7 });
      };

      const st = ScrollTrigger.create({
        trigger: section,
        start: "top 75%",
        end: "bottom 25%",
        refreshPriority: 6,
        onToggle: (self) => {
          inView = self.isActive;
          if (inView && !document.hidden) startShowcase();
          else showcase?.pause();
        },
      });

      const onVisibility = () => {
        if (document.hidden) {
          showcase?.pause();
        } else if (inView && !played) {
          startShowcase();
        }
      };
      document.addEventListener("visibilitychange", onVisibility);

      const onResize = () => {
        const nextWidth = window.innerWidth;
        if (Math.abs(nextWidth - lastWidth) <= 1) return;
        lastWidth = nextWidth;
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          apply(current, false);
        }, 120);
      };
      window.addEventListener("resize", onResize, { passive: true });

      return () => {
        window.clearTimeout(resizeTimer);
        window.removeEventListener("resize", onResize);
        document.removeEventListener("visibilitychange", onVisibility);
        showcase?.kill();
        showcase = null;
        gsap.killTweensOf([col, frame, base, stand]);
        st.kill();
        frame.dataset.cols = "1";
        label.textContent = MOBILE[0].label;
        dots.forEach((d, i) => d.classList.toggle("on", i === 0));
      };
    });

      return () => mm.revert();
    });
  }, []);

  return (
    <section className="devices" id="perangkat" ref={root}>
      <div className="device-stage">
        <div className="device-head">
          <h2>
            Tampilan rapi
            <br />
            di HP, tablet, dan desktop.
          </h2>
          <div className="device-width">390 px</div>
        </div>
        <div className="device-wrap">
          <div className="device-col">
            <div className="device-frame" data-cols="1" aria-hidden="true">
              <i className="cam" />
              <div className="screen">
                <div className="screen-hero">
                  <span />
                  <span />
                  <b />
                </div>
                <div className="screen-cards">
                  <div className="sc">
                    <i />
                    <span />
                    <span />
                  </div>
                  <div className="sc">
                    <i />
                    <span />
                    <span />
                  </div>
                  <div className="sc">
                    <i />
                    <span />
                    <span />
                  </div>
                </div>
              </div>
            </div>
            <div className="device-base" aria-hidden="true" />
            <div className="device-stand" aria-hidden="true">
              <i />
              <b />
            </div>
          </div>
        </div>
        <div className="device-steps" aria-hidden="true">
          <i className="on" />
          <i />
          <i />
          <i />
        </div>
      </div>
    </section>
  );
}
