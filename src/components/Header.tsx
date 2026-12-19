import { useCallback, useEffect, useRef, useState, type FocusEvent, type MouseEvent } from "react";
import { Logo } from "./Logo";
import { getLoadedScrollTrigger } from "../gsap-loader";
import { triggerGsapNow } from "../scheduleScene";

const LEFT = [
  { href: "#beranda", label: "Beranda" },
  { href: "#layanan", label: "Layanan" },
  { href: "#portofolio", label: "Portofolio" },
];
const RIGHT = [
  { href: "#harga", label: "Harga" },
  { href: "#kontak", label: "Kontak" },
];

type Props = {
  waiting?: boolean;
};

export function Header({ waiting = false }: Props) {
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const [active, setActive] = useState("#beranda");
  const openRef = useRef(false);
  const closeTimer = useRef<number | null>(null);
  const head = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const desktopMQ = useRef<MediaQueryList | null>(null);
  const reduceMQ = useRef<MediaQueryList | null>(null);
  const unlockScroll = useRef<(() => void) | null>(null);
  const openedByHover = useRef(false);
  const suppressHoverUntilLeave = useRef(false);

  const setMenuOpen = useCallback((next: boolean) => {
    openRef.current = next;
    if (!next) openedByHover.current = false;
    setOpen(next);
  }, []);

  useEffect(() => {
    desktopMQ.current = window.matchMedia("(min-width: 768px)");
    reduceMQ.current = window.matchMedia("(prefers-reduced-motion: reduce)");
  }, []);

  useEffect(() => {
    const ids = ["beranda", "layanan", "portofolio", "harga", "kontak"];
    const els = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (hit?.target.id) setActive(`#${hit.target.id}`);
      },
      { rootMargin: "-30% 0px -45% 0px", threshold: [0, 0.1, 0.25, 0.5] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    let last = window.scrollY;
    let acc = 0;
    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - last;
      if (dy !== 0) suppressHoverUntilLeave.current = false;
      setSolid(y > window.innerHeight * 1.7);
      if (dy > 0) {
        acc = 0;
        if (y > 80 && !head.current?.contains(document.activeElement)) {
          setMenuOpen(false);
        }
      } else {
        acc += -dy;
        if (acc >= 24 && desktopMQ.current?.matches) {
          openedByHover.current = false;
          setMenuOpen(true);
          acc = 0;
        }
      }
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [setMenuOpen]);

  useEffect(() => {
    if (!open || reduceMQ.current?.matches) return;
    const tag = head.current?.querySelector<SVGGElement>(".logo-tag");
    if (!tag || typeof tag.animate !== "function") return;
    tag.style.transformBox = "view-box";
    tag.style.transformOrigin = "166px 275px";
    const anim = tag.animate(
      [
        { transform: "rotate(12deg)" },
        { transform: "rotate(-6deg)", offset: 0.45 },
        { transform: "rotate(3deg)", offset: 0.72 },
        { transform: "rotate(0deg)" },
      ],
      { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
    return () => {
      anim.cancel();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        suppressHoverUntilLeave.current = true;
        setMenuOpen(false);
        if (head.current?.contains(document.activeElement)) {
          menuButton.current?.focus();
        }
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (head.current && !head.current.contains(e.target as Node)) {
        suppressHoverUntilLeave.current = false;
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, setMenuOpen]);

  useEffect(() => {
    if (!open || waiting) return;
    const mq = desktopMQ.current ?? window.matchMedia("(min-width: 768px)");
    const main = document.querySelector<HTMLElement>("main");
    const footer = document.querySelector<HTMLElement>("footer");
    let locked = false;
    let prevOverflow = "";

    const release = () => {
      if (!locked) return;
      document.body.style.overflow = prevOverflow;
      if (main) main.inert = false;
      if (footer) footer.inert = false;
      locked = false;
    };

    const applyLock = () => {
      const shouldLock = !mq.matches;
      if (shouldLock && !locked) {
        prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        if (main) main.inert = true;
        if (footer) footer.inert = true;
        locked = true;
      } else if (!shouldLock && locked) {
        release();
      }
    };

    unlockScroll.current = release;
    applyLock();
    mq.addEventListener("change", applyLock);
    return () => {
      mq.removeEventListener("change", applyLock);
      release();
      unlockScroll.current = null;
    };
  }, [open, waiting]);

  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    },
    [],
  );

  const cancelClose = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const armClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => {
      if (!head.current?.contains(document.activeElement)) {
        setMenuOpen(false);
      }
    }, 600);
  };

  const handleBlur = (e: FocusEvent<HTMLElement>) => {
    if (!openRef.current) return;
    const next = e.relatedTarget;
    if (next instanceof Node && !e.currentTarget.contains(next)) {
      cancelClose();
      setMenuOpen(false);
    }
  };

  const openFromHover = () => {
    if (!desktopMQ.current?.matches) return;
    cancelClose();
    if (!openRef.current) {
      openedByHover.current = true;
      setMenuOpen(true);
    }
  };

  const go = (href: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button !== 0) return;
    const el = document.querySelector<HTMLElement>(href);
    if (!el) return;
    e.preventDefault();
    triggerGsapNow();
    cancelClose();
    unlockScroll.current?.();
    suppressHoverUntilLeave.current = true;
    setMenuOpen(false);
    if (location.hash !== href) history.pushState(null, "", href);

    let y = 0;
    if (href === "#beranda") {
      y = 0;
    } else {
      const ST = getLoadedScrollTrigger();
      const pinned = ST?.getAll().find(
        (st) => Boolean(st.pin) && (st.trigger === el || st.pin === el),
      );
      if (pinned) {
        y = pinned.start;
      } else {
        const spacer = el.closest<HTMLElement>(".pin-spacer");
        const target = spacer ?? el;
        y = target.getBoundingClientRect().top + window.scrollY;
      }
    }

    const reduce = reduceMQ.current?.matches ?? false;
    window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  };

  return (
    <header
      ref={head}
      className={`header${open ? " open" : ""}${solid ? " solid" : ""}`}
      inert={waiting}
      onBlur={handleBlur}
      onMouseLeave={() => {
        suppressHoverUntilLeave.current = false;
        if (desktopMQ.current?.matches) armClose();
      }}
    >
      <div
        className="scrim"
        aria-hidden="true"
        onClick={() => {
          suppressHoverUntilLeave.current = false;
          setMenuOpen(false);
        }}
      />
      <nav
        id="site-nav"
        className="nav-shell"
        aria-label="Navigasi utama"
        onMouseEnter={() => {
          suppressHoverUntilLeave.current = false;
          openFromHover();
        }}
        onMouseMove={() => {
          if (!suppressHoverUntilLeave.current) openFromHover();
        }}
        onMouseLeave={() => {
          suppressHoverUntilLeave.current = false;
        }}
      >
        <div className="logo-slot">
          <button
            ref={menuButton}
            type="button"
            className={`logo-btn${waiting ? " waiting" : ""}`}
            aria-controls="site-nav"
            aria-label={open ? "Tutup menu navigasi Ewooth Studio" : "Buka menu navigasi Ewooth Studio"}
            aria-expanded={open}
            onClick={(e) => {
              cancelClose();
              if (e.detail > 0 && openedByHover.current && openRef.current) {
                openedByHover.current = false;
                suppressHoverUntilLeave.current = false;
                return;
              }
              const next = !openRef.current;
              openedByHover.current = false;
              suppressHoverUntilLeave.current = !next;
              setMenuOpen(next);
            }}
          >
            <Logo size={40} decorative />
          </button>
        </div>
        <div className="nav-left wing" aria-hidden={!open} inert={!open}>
          {LEFT.map((item, i) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={active === item.href ? "location" : undefined}
              className={`nav-item${active === item.href ? " on" : ""}`}
              style={{ ["--d" as string]: `${(LEFT.length - 1 - i) * 35}ms`, ["--dc" as string]: `${i * 35}ms` }}
              onClick={go(item.href)}
            >
              {item.label}
            </a>
          ))}
        </div>
        <div className="nav-right wing" aria-hidden={!open} inert={!open}>
          {RIGHT.map((item, i) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={active === item.href ? "location" : undefined}
              className={`nav-item${active === item.href ? " on" : ""}`}
              style={{ ["--d" as string]: `${i * 35}ms`, ["--dc" as string]: `${(RIGHT.length - i) * 35}ms` }}
              onClick={go(item.href)}
            >
              {item.label}
            </a>
          ))}
          <a
            className="nav-item btn btn-primary mulai"
            href="#kontak"
            style={{ ["--d" as string]: "70ms", ["--dc" as string]: "0ms" }}
            onClick={go("#kontak")}
          >
            Mulai
          </a>
        </div>
      </nav>
    </header>
  );
}
