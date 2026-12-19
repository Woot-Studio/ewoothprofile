import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { ScrollTrigger } from "gsap/ScrollTrigger";
import { scheduleGsapScene } from "../scheduleScene";
import { registerShot } from "../shots";

const ITEMS = [
  {
    id: "compro",
    title: "Website Company Profile",
    body: "Kenalkan bisnis, layanan, dan kredibilitas perusahaan dalam satu website yang rapi dan mudah dipercaya.",
  },
  {
    id: "landing",
    title: "Landing Page",
    body: "Satu halaman yang fokus ke penawaran. Cocok untuk kampanye, promo, dan meningkatkan konversi.",
  },
  {
    id: "redesign",
    title: "Redesign Website",
    body: "Perbarui tampilan website lama supaya lebih modern, cepat, dan nyaman dipakai di semua perangkat.",
  },
] as const;

const MIN_SPLIT = 12;
const MAX_SPLIT = 88;

function clampSplit(value: number) {
  return Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, value));
}

export function Services() {
  const root = useRef<HTMLElement>(null);
  const redesignRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const stRef = useRef<ScrollTrigger | null>(null);
  const activeRef = useRef(0);
  const splitRef = useRef(50);
  const draggingRef = useRef(false);
  const userControlledSplit = useRef(false);

  const [active, setActive] = useState(0);
  const [split, setSplit] = useState(50);

  const syncActive = (next: number) => {
    if (activeRef.current === next) return;
    activeRef.current = next;
    setActive(next);
  };

  const applySplit = (next: number) => {
    const clamped = clampSplit(next);
    splitRef.current = clamped;
    setSplit(clamped);
  };

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    return scheduleGsapScene(4, ({ gsap }) => {
      const mm = gsap.matchMedia();

      mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        const layers = [...section.querySelectorAll<HTMLElement>(".slayer")];
        if (layers.length < 3) return;

        syncActive(0);
        userControlledSplit.current = false;
        applySplit(80);
        gsap.set(layers[0], { autoAlpha: 1 });
        gsap.set(layers[1], { autoAlpha: 0 });
        gsap.set(layers[2], { autoAlpha: 0 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: "+=270%",
            pin: true,
            scrub: 1,
            refreshPriority: 3,
            snap: { snapTo: 1 / 2, duration: 0.35, ease: "power2.inOut" },
            onUpdate: (self) => {
              if (self.progress < 0.6) userControlledSplit.current = false;
              syncActive(Math.min(ITEMS.length - 1, Math.floor(self.progress * ITEMS.length)));
            },
          },
        });
        stRef.current = tl.scrollTrigger ?? null;

        tl.to(layers[1], { autoAlpha: 1, duration: 0.08 }, 0.3);
        tl.to(layers[0], { autoAlpha: 0, duration: 0.08 }, 0.3);
        tl.to(layers[2], { autoAlpha: 1, duration: 0.08 }, 0.64);
        tl.to(layers[1], { autoAlpha: 0, duration: 0.08 }, 0.64);

        const splitProxy = { v: 80 };
        tl.to(
          splitProxy,
          {
            v: 20,
            duration: 0.3,
            ease: "none",
            onUpdate: () => {
              if (userControlledSplit.current) return;
              const rounded = Math.round(splitProxy.v);
              if (rounded !== Math.round(splitRef.current)) {
                applySplit(splitProxy.v);
              } else if (redesignRef.current) {
                redesignRef.current.style.setProperty("--split", `${splitProxy.v.toFixed(1)}%`);
              }
            },
          },
          0.66,
        );

        const unregister = registerShot("s6", () => {
          const st = tl.scrollTrigger;
          if (st) window.scrollTo(0, st.end);
        });

        return () => {
          stRef.current = null;
          unregister?.();
        };
      });

      mm.add("(max-width: 767px), (prefers-reduced-motion: reduce)", () => {
        stRef.current = null;
        applySplit(50);
      });

      return () => {
        stRef.current = null;
        mm.revert();
      };
    });
  }, []);

  const selectService = (index: number) => {
    syncActive(index);
    const st = stRef.current;
    if (st) {
      const targetY = st.start + (index / (ITEMS.length - 1)) * (st.end - st.start);
      window.scrollTo({ top: targetY, behavior: "auto" });
    }
  };

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next: number | null = null;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      next = (index + 1) % ITEMS.length;
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      next = (index - 1 + ITEMS.length) % ITEMS.length;
    } else if (e.key === "Home") {
      next = 0;
    } else if (e.key === "End") {
      next = ITEMS.length - 1;
    }
    if (next === null) return;
    e.preventDefault();
    tabRefs.current[next]?.focus();
    selectService(next);
  };

  const updateSplitFromClientX = (clientX: number) => {
    const box = redesignRef.current?.getBoundingClientRect();
    if (!box || box.width <= 0) return;
    const pct = ((clientX - box.left) / box.width) * 100;
    applySplit(pct);
  };

  const onHandlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    userControlledSplit.current = true;
    updateSplitFromClientX(e.clientX);
  };

  const onHandlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateSplitFromClientX(e.clientX);
  };

  const onHandlePointerEnd = () => {
    draggingRef.current = false;
  };

  const onHandleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null;
    if (e.key === "ArrowLeft") next = splitRef.current - 5;
    else if (e.key === "ArrowRight") next = splitRef.current + 5;
    else if (e.key === "Home") next = MIN_SPLIT;
    else if (e.key === "End") next = MAX_SPLIT;
    if (next === null) return;
    e.preventDefault();
    userControlledSplit.current = true;
    applySplit(next);
  };

  return (
    <section className="services" id="layanan" ref={root}>
      <div className="services-pin">
        <h2>
          Solusi website
          <br />
          sesuai kebutuhanmu.
        </h2>
        <div className="services-grid">
          <div className="slist">
            <div className="stabs" role="tablist" aria-label="Solusi website" aria-orientation="vertical">
              {ITEMS.map((item, i) => {
                const isActive = active === i;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      tabRefs.current[i] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`service-tab-${item.id}`}
                    className={`sitem-btn${isActive ? " on" : ""}`}
                    aria-selected={isActive}
                    aria-controls={`service-panel-${item.id}`}
                    tabIndex={isActive ? 0 : -1}
                    style={{ gridRow: i * 2 + 1 }}
                    onClick={() => selectService(i)}
                    onKeyDown={(e) => onTabKeyDown(e, i)}
                  >
                    <span className="sitem-title">{item.title}</span>
                  </button>
                );
              })}
            </div>
            {ITEMS.map((item, i) => {
              const isActive = active === i;
              return (
                <div
                  key={item.id}
                  id={`service-panel-${item.id}`}
                  role="tabpanel"
                  aria-labelledby={`service-tab-${item.id}`}
                  hidden={!isActive}
                  style={{ gridRow: i * 2 + 2 }}
                  className={`sitem-panel${isActive ? " on" : ""}`}
                >
                  <p>{item.body}</p>
                </div>
              );
            })}
          </div>
          <div className="sbrowser">
            <div className={`slayer compro${active === 0 ? " on" : ""}`} aria-hidden="true">
              <div className="mock-nav">
                <i />
                <b />
              </div>
              <div className="mock-hero">
                <span />
                <span />
                <em />
              </div>
              <div className="mock-row">
                <i />
                <i />
                <i />
              </div>
            </div>
            <div className={`slayer landing${active === 1 ? " on" : ""}`} aria-hidden="true">
              <div className="offer">
                <strong>Penawaran</strong>
                <span className="offer-label">Nama bisnis</span>
                <span className="offer-field" />
                <span className="offer-label">WhatsApp</span>
                <span className="offer-field" />
                <span className="offer-label">Kebutuhan</span>
                <span className="offer-field tall" />
                <b>Kirim penawaran</b>
              </div>
            </div>
            <div
              ref={redesignRef}
              className={`slayer redesign${active === 2 ? " on" : ""}`}
              style={{ ["--split" as string]: `${split.toFixed(1)}%` }}
            >
              <div className="before" aria-hidden="true">
                <div className="old-nav" />
                <div className="old-grid">
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
              </div>
              <div className="after" aria-hidden="true">
                <div className="new-nav">
                  <b />
                </div>
                <div className="new-hero" />
                <div className="new-cards">
                  <i />
                  <i />
                </div>
              </div>
              <div
                className="handle"
                role="slider"
                tabIndex={active === 2 ? 0 : -1}
                aria-label="Perbandingan tampilan website lama dan baru"
                aria-valuemin={MIN_SPLIT}
                aria-valuemax={MAX_SPLIT}
                aria-valuenow={Math.round(split)}
                aria-valuetext={`${Math.round(split)}% tampilan lama`}
                onPointerDown={onHandlePointerDown}
                onPointerMove={onHandlePointerMove}
                onPointerUp={onHandlePointerEnd}
                onPointerCancel={onHandlePointerEnd}
                onLostPointerCapture={onHandlePointerEnd}
                onKeyDown={onHandleKeyDown}
              >
                <i aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
