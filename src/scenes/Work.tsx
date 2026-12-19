import { useEffect, useRef } from "react";
import { assetUrl } from "../constants";
import { scheduleGsapScene } from "../scheduleScene";
import { registerShot } from "../shots";

type Project = {
  slug: string;
  name: string;
  type: string;
  konsep?: boolean;
  href: string;
  img: string;
  webp: string;
  webp800: string;
  w: number;
  h: number;
  cta: string;
};

const PROJECTS: readonly Project[] = [
  {
    slug: "ewooth",
    name: "Ewooth Studio",
    type: "Company profile",
    href: "https://ewoot.my.id/",
    img: assetUrl("work/ewooth.jpg"),
    webp: assetUrl("work/ewooth.webp"),
    webp800: assetUrl("work/ewooth-800.webp"),
    w: 1440,
    h: 1800,
    cta: "Buka Ewooth Studio",
  },
  {
    slug: "pull",
    name: "PULL",
    type: "Landing page",
    href: "https://pull-landing-page.vercel.app/",
    img: assetUrl("work/pull.jpg"),
    webp: assetUrl("work/pull.webp"),
    webp800: assetUrl("work/pull-800.webp"),
    w: 1440,
    h: 1600,
    cta: "Buka PULL",
  },
  {
    slug: "cocopra",
    name: "Cocopra",
    type: "Landing page",
    konsep: true,
    href: "https://cocopra-id.vercel.app/",
    img: assetUrl("work/cocopra.jpg"),
    webp: assetUrl("work/cocopra.webp"),
    webp800: assetUrl("work/cocopra-800.webp"),
    w: 1440,
    h: 1700,
    cta: "Buka Cocopra",
  },
];

export function Work() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = root.current;
    if (!section) return;

    return scheduleGsapScene(6, ({ gsap }) => {
      const mm = gsap.matchMedia();

    const mountDesktopTimeline = (cropShift: number) => {
      const slides = [...section.querySelectorAll<HTMLElement>(".wslide")];
      if (slides.length === 0) return;

      gsap.set(slides.slice(1), { yPercent: 100 });
      gsap.set(section.querySelectorAll(".crop"), { autoAlpha: 0 });
      gsap.set(section.querySelectorAll(".work-cta"), { autoAlpha: 0, y: 8 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "+=480%",
          pin: true,
          scrub: 1,
          refreshPriority: 1,
        },
      });

      slides.forEach((slide, i) => {
        const t = i;
        const shotEl = slide.querySelector<HTMLElement>(".shot");
        const off = slide.querySelector<HTMLElement>(".screen-off");
        const crops = slide.querySelectorAll<HTMLElement>(".crop");
        const cta = slide.querySelector<HTMLElement>(".work-cta");
        if (off) {
          tl.to(off, { autoAlpha: 0, duration: 0.16, ease: "expo.out" }, t);
        }
        const travel = slide.getAttribute("data-slug") === "pull" ? 0 : -28;
        if (shotEl) {
          tl.to(shotEl, { yPercent: travel, ease: "none", duration: 0.42 }, t + 0.16);
        }
        if (crops[0]) {
          tl.fromTo(
            crops[0],
            { x: 0, autoAlpha: 0, scale: 0.9 },
            { x: -cropShift, autoAlpha: 1, scale: 1, duration: 0.18, ease: "power3.out" },
            t + 0.58,
          );
        }
        if (crops[1]) {
          tl.fromTo(
            crops[1],
            { x: 0, autoAlpha: 0, scale: 0.9 },
            { x: cropShift, autoAlpha: 1, scale: 1, duration: 0.18, ease: "power3.out" },
            t + 0.62,
          );
        }
        if (cta) {
          tl.to(cta, { autoAlpha: 1, y: 0, duration: 0.14 }, t + 0.66);
        }
        if (i < slides.length - 1) {
          tl.to(slide, { yPercent: -100, ease: "none", duration: 0.22 }, t + 0.78);
          tl.to(slides[i + 1], { yPercent: 0, ease: "none", duration: 0.22 }, t + 0.78);
        }
      });

      const unregisterShot = registerShot("s8", () => {
        const st = tl.scrollTrigger;
        if (st) window.scrollTo(0, st.end);
      });

      return () => {
        unregisterShot();
      };
    };

    mm.add("(min-width: 1025px) and (prefers-reduced-motion: no-preference)", () =>
      mountDesktopTimeline(70),
    );
    mm.add("(min-width: 768px) and (max-width: 1024px) and (prefers-reduced-motion: no-preference)", () =>
      mountDesktopTimeline(26),
    );

      return () => mm.revert();
    });
  }, []);

  return (
    <section className="work" id="portofolio" ref={root}>
      <h2 className="sr-only">Hasil karya kami.</h2>
      <div className="work-stage">
        {PROJECTS.map((p, i) => (
          <article className="wslide" data-slug={p.slug} key={p.slug}>
            <div className="wtop">
              <p aria-hidden="true">Hasil karya kami.</p>
              <span>
                {String(i + 1).padStart(2, "0")}/{String(PROJECTS.length).padStart(2, "0")}
              </span>
            </div>
            <div className="wcopy">
              <h3>{p.name}</h3>
              <p className="wtype">
                {p.type}
                {p.konsep ? <span className="konsep">Konsep</span> : null}
              </p>
              <a className="btn btn-primary work-cta" href={p.href} target="_blank" rel="noopener noreferrer">
                {p.cta}
                <span className="sr-only"> (buka di tab baru)</span>
              </a>
            </div>
            <div className="laptop">
              <div className="laptop-screen">
                <picture style={{ display: "contents" }}>
                  <source
                    srcSet={`${p.webp800} 800w, ${p.webp} 1440w`}
                    sizes="(max-width: 767px) 92vw, 640px"
                    type="image/webp"
                  />
                  <img
                    className="shot"
                    src={p.img}
                    alt={`Pratinjau website ${p.name}`}
                    width={p.w}
                    height={p.h}
                    loading="lazy"
                    decoding="async"
                  />
                </picture>
                <div className="screen-off" aria-hidden="true">
                  <img src={assetUrl("favicon.png")} alt="" width={64} height={74} loading="lazy" decoding="async" />
                </div>
              </div>
              <div className="crop c1" style={{ overflow: "hidden" }} aria-hidden="true">
                <picture style={{ display: "contents" }}>
                  <source srcSet={p.webp800} type="image/webp" />
                  <img
                    src={p.img}
                    alt=""
                    width={p.w}
                    height={p.h}
                    loading="lazy"
                    decoding="async"
                    style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 20%" }}
                  />
                </picture>
              </div>
              <div className="crop c2" style={{ overflow: "hidden" }} aria-hidden="true">
                <picture style={{ display: "contents" }}>
                  <source srcSet={p.webp800} type="image/webp" />
                  <img
                    src={p.img}
                    alt=""
                    width={p.w}
                    height={p.h}
                    loading="lazy"
                    decoding="async"
                    style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 72%" }}
                  />
                </picture>
              </div>
              <div className="laptop-base" aria-hidden="true" />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
