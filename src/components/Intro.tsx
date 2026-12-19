import { useEffect, useRef, useState } from "react";
import { Logo } from "./Logo";
import { getViewportWidth } from "../scheduleScene";
import { prefersReducedMotion, skipIntro } from "../shots";

type Props = {
  onDone: () => void;
};

type Placement = {
  x: number;
  y: number;
  scale: number;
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

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
}

export function Intro({ onDone }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [logoSize] = useState(() => (getViewportWidth() < 768 ? 150 : 220));
  const [revisited] = useState(readIntroSeen);
  const [logoLight, setLogoLight] = useState(true);

  useEffect(() => {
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

    let cancelled = false;
    let rafId = 0;
    const timers: number[] = [];
    const animations: Animation[] = [];

    const scheduleTimer = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timers.push(id);
      return id;
    };

    const runAnim = (
      target: Element | null,
      keyframes: Keyframe[],
      options: KeyframeAnimationOptions,
    ): Animation | null => {
      if (!target || typeof target.animate !== "function") return null;
      const anim = target.animate(keyframes, options);
      animations.push(anim);
      return anim;
    };

    const measurePlacement = (): Placement => {
      const btn = document.querySelector<HTMLElement>(".logo-btn");
      const lr = logo.getBoundingClientRect();
      const br = btn?.getBoundingClientRect();
      if (!br || lr.width <= 0) {
        return { x: 0, y: -window.innerHeight * 0.36, scale: 40 / logoSize };
      }
      return {
        x: br.left + br.width / 2 - (lr.left + lr.width / 2),
        y: br.top + br.height / 2 - (lr.top + lr.height / 2),
        scale: br.width / lr.width,
      };
    };

    const finish = () => {
      if (cancelled) return;
      markIntroSeen();
      onDone();
    };

    const startMorph = () => {
      if (cancelled) return;
      const morphDur = revisited ? 320 : 360;
      const place = measurePlacement();

      if (tag) {
        tag.style.animation = "none";
        runAnim(
          tag,
          [{ transform: "rotate(10deg)" }, { transform: "rotate(0deg)" }],
          { duration: 200, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)", fill: "forwards" },
        );
      }

      if (meter && !revisited) {
        runAnim(meter, [{ opacity: 1 }, { opacity: 0 }], { duration: 110, fill: "forwards" });
      }

      const logoAnim = runAnim(
        logo,
        [
          { transform: "translate(-50%, -50%) translate3d(0px, 0px, 0) scale(1)" },
          {
            transform: `translate(-50%, -50%) translate3d(${place.x.toFixed(1)}px, ${place.y.toFixed(1)}px, 0) scale(${place.scale.toFixed(4)})`,
          },
        ],
        {
          duration: morphDur,
          easing: "cubic-bezier(0.87, 0, 0.13, 1)",
          fill: "forwards",
        },
      );

      runAnim(shade, [{ opacity: 1 }, { opacity: 0 }], {
        duration: morphDur,
        easing: "cubic-bezier(0.45, 0, 0.55, 1)",
        fill: "forwards",
      });

      scheduleTimer(() => setLogoLight(false), Math.round(morphDur * 0.82));

      // Crisp GPU headline reveal strictly for the active breakpoint's h1 lines.
      const isDesktop = window.matchMedia("(min-width: 768px)").matches;
      const lineSelector = isDesktop ? "#beranda h1 .desk-lines .ln" : "#beranda h1 .mob-lines .ln";
      const lines = document.querySelectorAll<HTMLElement>(lineSelector);
      lines.forEach((line, i) => {
        runAnim(
          line,
          [
            { opacity: 0, transform: "translate3d(0, 24px, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          {
            duration: 340,
            delay: 60 + i * 50,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            fill: "backwards",
          },
        );
      });

      if (logoAnim) {
        void logoAnim.finished.then(finish, () => {});
      } else {
        scheduleTimer(finish, morphDur);
      }
    };

    if (revisited) {
      if (tag) tag.style.animation = "none";
      scheduleTimer(startMorph, 40);
    } else {
      const countDur = 450;
      const startTime = performance.now();
      let lastInt = -1;

      const step = (now: number) => {
        if (cancelled) return;
        const raw = Math.min(1, (now - startTime) / countDur);
        const eased = easeInOutQuad(raw);
        const v = Math.round(eased * 100);
        if (v !== lastInt) {
          lastInt = v;
          count.textContent = String(v).padStart(3, "0");
        }
        bar.style.transform = `scaleX(${eased.toFixed(4)})`;

        if (raw < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          rafId = 0;
          scheduleTimer(startMorph, 40);
        }
      };

      rafId = window.requestAnimationFrame(step);
    }

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
      animations.forEach((anim) => anim.cancel());
      if (tag) tag.style.animation = "";
      bar.style.transform = "";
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
