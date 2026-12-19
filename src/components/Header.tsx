import { useCallback, useEffect, useRef, useState, type FocusEvent, type MouseEvent } from "react";
import { Logo } from "./Logo";
import { scrollToSection } from "../scrollNav";

const LEFT = [
  { href: "#beranda", label: "Beranda" },
  { href: "#layanan", label: "Layanan" },
  { href: "#harga", label: "Harga" },
];
const RIGHT = [
  { href: "#portofolio", label: "Portofolio" },
  { href: "#kontak", label: "Kontak" },
];
const SECTION_IDS = ["beranda", "layanan", "harga", "portofolio", "kontak"] as const;

type Props = {
  waiting?: boolean;
};

export function Header({ waiting = false }: Props) {
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const [active, setActive] = useState("#beranda");
  const openRef = useRef(false);
  const solidRef = useRef(false);
  const activeRef = useRef("#beranda");
  const closeTimer = useRef<number | null>(null);
  const head = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const desktopMQ = useRef<MediaQueryList | null>(null);
  const reduceMQ = useRef<MediaQueryList | null>(null);
  const unlockScroll = useRef<(() => void) | null>(null);
  const openedByHover = useRef(false);
  const openedByScroll = useRef(false);
  const pointerInside = useRef(false);
  const suppressHoverUntilLeave = useRef(false);

  const setMenuOpen = useCallback((next: boolean) => {
    openRef.current = next;
    if (!next) {
      openedByHover.current = false;
      openedByScroll.current = false;
    }
    setOpen(next);
  }, []);

  const cancelClose = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const armClose = useCallback(
    (delay = 600) => {
      cancelClose();
      closeTimer.current = window.setTimeout(() => {
        closeTimer.current = null;
        if (!pointerInside.current && !head.current?.contains(document.activeElement)) {
          setMenuOpen(false);
        }
      }, delay);
    },
    [cancelClose, setMenuOpen],
  );

  useEffect(() => {
    desktopMQ.current = window.matchMedia("(min-width: 768px)");
    reduceMQ.current = window.matchMedia("(prefers-reduced-motion: reduce)");
  }, []);

  useEffect(() => {
    const sections = SECTION_IDS.map((id) => ({
      id,
      href: `#${id}`,
      el: document.getElementById(id),
    })).filter(
      (entry): entry is { id: (typeof SECTION_IDS)[number]; href: string; el: HTMLElement } => entry.el !== null,
    );

    let last = window.scrollY;
    let acc = 0;
    let rafId: number | null = null;

    const syncSections = () => {
      rafId = null;
      const vh = window.innerHeight;
      const threshold = vh * 0.35;
      const scrollY = window.scrollY;
      const atBottom = scrollY > 0 && vh + scrollY >= document.documentElement.scrollHeight - 4;

      let nextSolid = solidRef.current;
      let nextActive = "#beranda";

      for (const { id, href, el } of sections) {
        const target = el.closest<HTMLElement>(".pin-spacer") ?? el;
        const rect = target.getBoundingClientRect();
        if (id === "beranda") {
          nextSolid = rect.bottom <= 84;
        }
        if (rect.top <= threshold) {
          nextActive = href;
        }
      }

      if (atBottom) {
        nextActive = "#kontak";
      }

      if (nextSolid !== solidRef.current) {
        solidRef.current = nextSolid;
        setSolid(nextSolid);
      }
      if (nextActive !== activeRef.current) {
        activeRef.current = nextActive;
        setActive(nextActive);
      }
    };

    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncSections);
    };

    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - last;
      if (dy !== 0) suppressHoverUntilLeave.current = false;
      scheduleSync();
      if (dy > 0) {
        acc = 0;
        if (openRef.current && y > 80 && !head.current?.contains(document.activeElement)) {
          cancelClose();
          setMenuOpen(false);
        }
      } else if (dy < 0) {
        acc += -dy;
        if (desktopMQ.current?.matches) {
          if (openRef.current) {
            if (openedByScroll.current && !pointerInside.current) {
              armClose(2600);
            }
            acc = 0;
          } else if (acc >= 140) {
            openedByHover.current = false;
            openedByScroll.current = true;
            setMenuOpen(true);
            if (!pointerInside.current) {
              armClose(2600);
            }
            acc = 0;
          }
        }
      }
      last = y;
    };

    if (last > 0) {
      scheduleSync();
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", scheduleSync, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", scheduleSync);
    };
  }, [armClose, cancelClose, setMenuOpen]);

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
        cancelClose();
        suppressHoverUntilLeave.current = true;
        setMenuOpen(false);
        if (head.current?.contains(document.activeElement)) {
          menuButton.current?.focus();
        }
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (head.current && !head.current.contains(e.target as Node)) {
        cancelClose();
        pointerInside.current = false;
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
  }, [cancelClose, open, setMenuOpen]);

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

  useEffect(() => () => cancelClose(), [cancelClose]);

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
    openedByScroll.current = false;
    if (!openRef.current) {
      openedByHover.current = true;
      setMenuOpen(true);
    }
  };

  const go = (href: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button !== 0) return;
    if (!document.querySelector(href)) return;
    e.preventDefault();
    cancelClose();
    unlockScroll.current?.();
    suppressHoverUntilLeave.current = true;
    setMenuOpen(false);
    void scrollToSection(href, { focusTarget: true });
  };

  return (
    <header
      ref={head}
      className={`header${open ? " open" : ""}${solid ? " solid" : ""}`}
      inert={waiting}
      onFocusCapture={() => {
        cancelClose();
        openedByScroll.current = false;
      }}
      onBlur={handleBlur}
      onMouseLeave={() => {
        pointerInside.current = false;
        suppressHoverUntilLeave.current = false;
        if (desktopMQ.current?.matches) armClose(600);
      }}
    >
      <div
        className="scrim"
        aria-hidden="true"
        onClick={() => {
          cancelClose();
          suppressHoverUntilLeave.current = false;
          setMenuOpen(false);
        }}
      />
      <nav
        id="site-nav"
        className="nav-shell"
        aria-label="Navigasi utama"
        onMouseEnter={() => {
          pointerInside.current = true;
          suppressHoverUntilLeave.current = false;
          openFromHover();
        }}
        onMouseMove={() => {
          pointerInside.current = true;
          if (!suppressHoverUntilLeave.current) openFromHover();
        }}
        onMouseLeave={() => {
          pointerInside.current = false;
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
                openedByScroll.current = false;
                suppressHoverUntilLeave.current = false;
                return;
              }
              const next = !openRef.current;
              openedByHover.current = false;
              openedByScroll.current = false;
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
