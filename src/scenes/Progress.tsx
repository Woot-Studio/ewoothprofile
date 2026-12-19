import { useEffect, useRef } from "react";
import { assetUrl } from "../constants";
import { scheduleGsapScene } from "../scheduleScene";
import { registerShot } from "../shots";

const STOPS = [
  { name: "Brief", day: "Hari 1" },
  { name: "Wireframe", day: "Hari 3" },
  { name: "Desain", day: "Hari 7" },
  { name: "Live", day: "Hari 14" },
] as const;

const BRIEF_FIELDS = [
  ["Nama bisnis", 72],
  ["Kebutuhan", 84],
  ["Referensi", 48],
  ["Deadline", 36],
] as const;

export function Progress() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = root.current;
    if (!section) return;

    return scheduleGsapScene(2, ({ gsap }) => {
      const mm = gsap.matchMedia();

    mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      const panels = section.querySelector<HTMLElement>(".panels");
      const fill = section.querySelector<HTMLElement>(".pfill");
      const stops = [...section.querySelectorAll<HTMLElement>(".stop i")];
      const lines = [...section.querySelectorAll<HTMLElement>(".type-line")];
      if (!panels || !fill) return;

      gsap.set(fill, { scaleX: 0, transformOrigin: "left center" });
      gsap.set(lines, { scaleX: 0, transformOrigin: "left center" });

      let lastReached = -1;
      const syncStops = (p: number) => {
        const reached = Math.min(STOPS.length - 1, Math.floor((p + 1e-4) * 3));
        if (reached === lastReached) return;
        lastReached = reached;
        stops.forEach((dot, i) => dot.classList.toggle("on", i <= reached));
      };

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "+=300%",
          pin: true,
          scrub: 1,
          refreshPriority: 5,
          onUpdate: (self) => {
            syncStops(self.progress);
          },
        },
      });
      tl.to(panels, { xPercent: -75, ease: "none", duration: 1 }, 0);
      tl.to(fill, { scaleX: 1, ease: "none", duration: 1 }, 0);
      lines.forEach((line, i) => {
        tl.to(line, { scaleX: 1, ease: "none", duration: 0.08 }, 0.02 + i * 0.035);
      });

      const unregisterShot = registerShot("s4", () => {
        const st = tl.scrollTrigger;
        if (st) window.scrollTo(0, st.end);
      });

      return () => {
        unregisterShot();
        stops.forEach((dot, i) => dot.classList.toggle("on", i === 0));
      };
    });

    mm.add("(max-width: 767px) and (prefers-reduced-motion: no-preference)", () => {
      const fill = section.querySelector<HTMLElement>(".pfill");
      const stops = [...section.querySelectorAll<HTMLElement>(".stop i")];
      const panels = [...section.querySelectorAll<HTMLElement>(".panel")];
      if (!fill || panels.length === 0) return;

      section.classList.add("scrubbed");
      gsap.set(fill, { scaleX: 0, transformOrigin: "left center" });

      let currentPanel = -1;
      const show = (n: number) => {
        if (n === currentPanel) return;
        currentPanel = n;
        panels.forEach((panel, i) => panel.classList.toggle("on", i === n));
        stops.forEach((dot, i) => dot.classList.toggle("on", i <= n));
      };
      show(0);

      const st = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
          refreshPriority: 5,
          onUpdate: (self) => {
            const active = Math.min(panels.length - 1, Math.floor(self.progress * panels.length));
            show(active);
          },
        },
      });
      st.to(fill, { scaleX: 1, ease: "none", duration: 1 }, 0);

      return () => {
        section.classList.remove("scrubbed");
        panels.forEach((panel, i) => panel.classList.toggle("on", i === 0));
        stops.forEach((dot, i) => dot.classList.toggle("on", i === 0));
      };
    });

      return () => mm.revert();
    });
  }, []);

  return (
    <section className="progress" id="proses" ref={root}>
      <div className="progress-pin">
        <h2>
          Progres jelas
          <br />
          dari brief sampai website live.
        </h2>
        <div className="ptrack">
          <div className="pline" aria-hidden="true">
            <div className="pfill" />
          </div>
          <div className="stops">
            {STOPS.map((s) => (
              <div className="stop" key={s.name}>
                <i aria-hidden="true" />
                <b>{s.name}</b>
                <small>{s.day}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="panels-clip">
          <div className="panels">
            <article className="panel on">
              <div className="sheet brief">
                <h3>Brief</h3>
                {BRIEF_FIELDS.map(([label, w]) => (
                  <span className="field-label" key={label}>
                    {label}
                    <span aria-hidden="true">
                      <i className="type-line" style={{ width: `${w}%` }} />
                      {label === "Deadline" ? <em className="caret" /> : null}
                    </span>
                  </span>
                ))}
              </div>
            </article>
            <article className="panel">
              <div className="sheet wire" aria-hidden="true">
                <div className="w-top">
                  <i />
                  <i />
                  <i />
                </div>
                <div className="w-hero" />
                <div className="w-row">
                  <i />
                  <i />
                  <i />
                </div>
                <div className="w-bot">
                  <i />
                  <i />
                </div>
              </div>
            </article>
            <article className="panel">
              <div className="sheet design" aria-hidden="true">
                <div className="d-hero">
                  <span />
                  <span />
                  <b />
                </div>
                <div className="d-row">
                  <i />
                  <i className="photo" />
                  <i />
                </div>
              </div>
            </article>
            <article className="panel">
              <div className="sheet live">
                <div className="urlbar">
                  <i className="live-dot" aria-hidden="true" />
                  namabisnis.com
                </div>
                <picture style={{ display: "contents" }}>
                  <source
                    srcSet={`${assetUrl("work/ewooth-800.webp")} 800w, ${assetUrl("work/ewooth.webp")} 1440w`}
                    sizes="(max-width: 767px) 92vw, 640px"
                    type="image/webp"
                  />
                  <img
                    src={assetUrl("work/ewooth.jpg")}
                    alt="Pratinjau website namabisnis.com"
                    width={1440}
                    height={1800}
                    loading="lazy"
                    decoding="async"
                  />
                </picture>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
