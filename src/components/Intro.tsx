import { useLayoutEffect, useRef, useState } from "react";
import { gsap } from "../gsap-setup";
import { Logo } from "./Logo";
import { prefersReducedMotion, skipIntro } from "../shots";

type Props = {
  onDone: () => void;
};

type Placement = {
  x: number;
  y: number;
  scale: number;
  cy: number;
};

function readIntroSeen(): boolean {
  try {
    return window.sessionStorage.getItem("ewooth-intro") === "1";
  } catch {
    return false;
  }
}

function markIntroSeen(): void {
  try {
    window.sessionStorage.setItem("ewooth-intro", "1");
  } catch {
    // Intro must complete even when storage is blocked.
  }
}

export function Intro({ onDone }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [logoSize] = useState(() => (typeof window !== "undefined" && window.innerWidth < 768 ? 150 : 220));
  const [revisited] = useState(readIntroSeen);
  const [logoLight, setLogoLight] = useState(true);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;

    if (skipIntro || prefersReducedMotion()) {
      onDone();
      return;
    }

    const shade = el.querySelector<HTMLElement>(".intro-shade");
    const logo = el.querySelector<HTMLElement>(".intro-logo");
    const count = el.querySelector<HTMLElement>(".load-count");
    const bar = el.querySelector<HTMLElement>(".progress-fill");
    const meter = el.querySelector<HTMLElement>(".intro-meter");
    const tag = el.querySelector<SVGGElement>(".logo-tag");
    if (!shade || !logo || !count || !bar) {
      onDone();
      return;
    }

    let cachedPlace: Placement | null = null;
    const onResize = () => {
      cachedPlace = null;
    };
    window.addEventListener("resize", onResize, { passive: true });

    const getPlace = (): Placement => {
      if (cachedPlace) return cachedPlace;
      const btn = document.querySelector<HTMLElement>(".logo-btn");
      const lr = logo.getBoundingClientRect();
      const br = btn?.getBoundingClientRect();
      if (!br || lr.width <= 0) {
        cachedPlace = { x: 0, y: -window.innerHeight * 0.36, scale: 40 / logoSize, cy: 40 };
        return cachedPlace;
      }
      cachedPlace = {
        x: br.left + br.width / 2 - (lr.left + lr.width / 2),
        y: br.top + br.height / 2 - (lr.top + lr.height / 2),
        scale: br.width / lr.width,
        cy: br.top + br.height / 2,
      };
      return cachedPlace;
    };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          markIntroSeen();
          onDone();
        },
      });

      if (tag) gsap.set(tag, { svgOrigin: "166 275" });
      const swing =
        tag && !revisited
          ? gsap.to(tag, {
              rotation: 14,
              yoyo: true,
              repeat: -1,
              duration: 0.7,
              ease: "sine.inOut",
              svgOrigin: "166 275",
            })
          : null;

      const counter = { n: 0 };
      if (!revisited) {
        tl.to(
          counter,
          {
            n: 100,
            duration: 1.35,
            ease: "power1.inOut",
            onUpdate: () => {
              count.textContent = String(Math.round(counter.n)).padStart(3, "0");
              bar.style.transform = `scaleX(${counter.n / 100})`;
            },
          },
          0,
        );
      }

      const morphAt = revisited ? 0.05 : 1.45;
      tl.add(() => {
        swing?.kill();
      }, morphAt);
      if (tag) {
        tl.to(tag, { rotation: 0, duration: 0.3, ease: "back.out(2)", svgOrigin: "166 275" }, morphAt);
      }
      if (meter && !revisited) {
        tl.to(meter, { autoAlpha: 0, duration: 0.15 }, morphAt);
      }

      tl.to(
        logo,
        {
          x: () => getPlace().x,
          y: () => getPlace().y,
          scale: () => getPlace().scale,
          duration: revisited ? 0.4 : 0.7,
          ease: "expo.inOut",
        },
        morphAt + 0.12,
      );
      tl.to(
        shade,
        {
          clipPath: () => `circle(0px at 50% ${getPlace().cy}px)`,
          duration: revisited ? 0.4 : 0.7,
          ease: "expo.inOut",
        },
        morphAt + 0.12,
      );
      tl.call(
        () => setLogoLight(false),
        undefined,
        morphAt + (revisited ? 0.4 : 0.68),
      );

      const isDesktop = window.matchMedia("(min-width: 768px)").matches;
      const lineSelector = isDesktop ? "#beranda h1 .desk-lines .ln" : "#beranda h1 .mob-lines .ln";
      const lines = document.querySelectorAll<HTMLElement>(lineSelector);
      if (lines.length > 0) {
        tl.from(
          lines,
          { y: 40, autoAlpha: 0, stagger: 0.08, duration: 0.6, ease: "power3.out" },
          morphAt + 0.55,
        );
      }
    }, el);

    return () => {
      window.removeEventListener("resize", onResize);
      ctx.revert();
    };
  }, [logoSize, onDone, revisited]);

  return (
    <div className="intro" ref={root} aria-hidden="true">
      <div className="intro-shade" />
      <div className="intro-logo">
        <Logo size={logoSize} light={logoLight} decorative />
      </div>
      <div className="intro-meter" hidden={revisited}>
        <div className="load-count">000</div>
        <div className="progress-track-mini">
          <div className="progress-fill" />
        </div>
      </div>
    </div>
  );
}
