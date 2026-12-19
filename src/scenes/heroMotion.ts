import type { GsapBundle } from "../gsap-loader";
import { registerShot } from "../shots";

const ORDER = ["nav", "hero", "price", "form", "lines", "mini", "wa"] as const;
type TileId = (typeof ORDER)[number];

type ScatterSpec = { x: number; y: number; w: number; h: number; r: number };

const SCATTER: Record<TileId, ScatterSpec> = {
  nav: { x: 0.74, y: 0.18, w: 230, h: 52, r: -6 },
  hero: { x: 0.72, y: 0.3, w: 270, h: 160, r: 7 },
  price: { x: 0.8, y: 0.54, w: 186, h: 108, r: 5 },
  wa: { x: 0.55, y: 0.58, w: 196, h: 46, r: -8 },
  mini: { x: 0.46, y: 0.7, w: 200, h: 136, r: -12 },
  form: { x: 0.68, y: 0.68, w: 186, h: 116, r: 4 },
  lines: { x: 0.84, y: 0.66, w: 156, h: 120, r: 8 },
};

const MOBILE_ROTS: readonly number[] = [-7, 6, -3, -4, 5, 4, -4];
const SCROLLED_H1_COLOR = "#6c7e8f";

function splitChars(root: HTMLElement): () => void {
  const lines = [...root.querySelectorAll<HTMLElement>(".ln")].map((el) => ({
    el,
    text: el.textContent ?? "",
  }));
  lines.forEach(({ el, text }) => {
    const frag = document.createDocumentFragment();
    for (const ch of text) {
      if (ch === " ") {
        frag.append(" ");
        continue;
      }
      const s = document.createElement("span");
      s.className = "ch";
      s.textContent = ch;
      frag.append(s);
    }
    el.replaceChildren(frag);
  });
  return () => {
    lines.forEach(({ el, text }) => {
      el.textContent = text;
    });
  };
}

type DragHandle = {
  enable: () => void;
  disable: () => void;
  kill: () => void;
  isDragging: boolean;
};

type GsapTween = ReturnType<GsapBundle["gsap"]["to"]>;

export function mountHeroMotion(section: HTMLElement, { gsap, ScrollTrigger }: GsapBundle): () => void {
  let mm: ReturnType<typeof gsap.matchMedia> | null = null;
  let resizeTimer = 0;
  let lastWidth = window.innerWidth;

  const build = () => {
    mm?.revert();
    mm = gsap.matchMedia();

    mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      const stage = section.querySelector<HTMLElement>(".stage");
      const copy = section.querySelector<HTMLElement>(".copy");
      const h1 = section.querySelector<HTMLElement>(".desk-lines");
      const body = section.querySelector<HTMLElement>(".hero-body");
      const ctas = section.querySelector<HTMLElement>(".hero-ctas");
      const browser = section.querySelector<HTMLElement>(".browser");
      const chrome = section.querySelector<HTMLElement>(".browser-chrome");
      const tiles = ORDER.map((id) => section.querySelector<HTMLElement>(`.tile[data-id="${id}"]`)).filter(
        (el): el is HTMLElement => el !== null,
      );
      if (!stage || !copy || !h1 || !body || !ctas || !browser || !chrome || tiles.length !== ORDER.length) {
        return;
      }

      // Batch all layout geometry reads before applying any inline styles.
      const k = Math.min(1.12, Math.max(0.72, window.innerWidth / 1280));
      const stageRect = stage.getBoundingClientRect();
      const browserRect = browser.getBoundingClientRect();
      const copyRect = copy.getBoundingClientRect();
      const slots = tiles.map((tile) => {
        const r = tile.getBoundingClientRect();
        return {
          left: r.left - browserRect.left,
          top: r.top - browserRect.top,
          width: r.width,
          height: r.height,
        };
      });

      // Keep left/top fixed at assembled slot origin and animate position via GPU-composited x/y.
      tiles.forEach((tile, i) => {
        const sc = SCATTER[ORDER[i]];
        const slot = slots[i];
        const startLeft = sc.x * stageRect.width - (browserRect.left - stageRect.left);
        const startTop = sc.y * stageRect.height - (browserRect.top - stageRect.top);
        gsap.set(tile, {
          position: "absolute",
          left: slot.left,
          top: slot.top,
          x: startLeft - slot.left,
          y: startTop - slot.top,
          width: sc.w * k,
          height: sc.h * k,
          rotation: sc.r,
          zIndex: 5,
          contain: "layout style",
          force3D: true,
        });
      });

      const targetCopyLeft = Math.max(28, stageRect.width * 0.055);
      const startCopyX = targetCopyLeft - (copyRect.left - stageRect.left);

      browser.style.setProperty("--skin", "0");
      gsap.set(chrome, { autoAlpha: 0, force3D: true });
      gsap.set(h1, { color: "#17324A" });
      gsap.set(copy, { x: startCopyX, y: 36, force3D: true });
      section.classList.add("hero-ready");

      const activeTweens = new Set<GsapTween>();
      let drags: DragHandle[] = [];
      let draggableRequested = false;
      let cancelled = false;
      let visible = true;
      let interactive = true;

      const drifts = tiles
        .map((tile, i) => {
          const driftEl = tile.querySelector<HTMLElement>(".drift");
          if (!driftEl) return null;
          return gsap.to(driftEl, {
            y: i % 2 === 0 ? 8 : -8,
            duration: 4.2 + (i % 4) * 0.45,
            yoyo: true,
            repeat: -1,
            ease: "sine.inOut",
            delay: i * 0.25,
            force3D: true,
          });
        })
        .filter((tw): tw is GsapTween => tw !== null);

      const quicks = tiles.map((tile) => {
        const handle = tile.querySelector<HTMLElement>(".tile-drag") ?? tile;
        return {
          x: gsap.quickTo(handle, "x", { duration: 0.45, ease: "power3.out" }),
          y: gsap.quickTo(handle, "y", { duration: 0.45, ease: "power3.out" }),
          el: handle,
          repelled: false,
        };
      });

      let raf = 0;
      let px = -9999;
      let py = -9999;
      let pointerActive = false;
      let pointerDirty = false;
      let scrollDirty = false;
      let hoveredIndex = -1;
      let draggingIndex = -1;

      // Split heading into .ch spans lazily on first desktop hover (zero boot layout cost).
      let charsSplit = false;
      let restoreChars: (() => void) | null = null;
      let chars: HTMLElement[] = [];
      let weights: number[] = [];
      let writtenWeights: number[] = [];
      let charOffsets: Array<{ dx: number; dy: number }> = [];
      let charsModified = false;

      const ensureCharsSplit = () => {
        if (charsSplit) return;
        charsSplit = true;
        restoreChars = splitChars(h1);
        chars = [...h1.querySelectorAll<HTMLElement>(".ch")];
        weights = chars.map(() => 800);
        writtenWeights = chars.map(() => 800);
        charOffsets = chars.map((ch) => {
          let ox = ch.offsetLeft;
          let oy = ch.offsetTop;
          let parent = ch.offsetParent;
          while (parent instanceof HTMLElement && parent !== copy) {
            ox += parent.offsetLeft;
            oy += parent.offsetTop;
            parent = parent.offsetParent;
          }
          return {
            dx: ox + ch.offsetWidth / 2,
            dy: oy + ch.offsetHeight / 2,
          };
        });
      };

      const resetCharsToBold = () => {
        if (!charsModified) return;
        charsModified = false;
        for (let i = 0; i < chars.length; i += 1) {
          if (writtenWeights[i] !== 800) {
            weights[i] = 800;
            writtenWeights[i] = 800;
            chars[i].style.fontVariationSettings = "";
          }
        }
      };

      const syncInteractive = (progress: number) => {
        const next = progress < 0.04 && visible && !document.hidden;
        if (next === interactive) return;
        interactive = next;
        section.classList.toggle("hero-scrubbed", !interactive);
        if (interactive) {
          drags.forEach((d) => d.enable());
          drifts.forEach((d) => d.resume());
        } else {
          drifts.forEach((d) => d.pause());
          drags.forEach((d) => d.disable());
          quicks.forEach((q) => {
            q.repelled = false;
            gsap.set(q.el, { x: 0, y: 0 });
          });
          resetCharsToBold();
        }
      };

      const resetLogoEyes = () => {
        document.querySelectorAll<SVGGElement>(".logo-eye").forEach((eye) => {
          eye.style.transform = "";
        });
      };

      const updateLogoEyes = () => {
        const eyes = [...document.querySelectorAll<SVGGElement>(".logo-eye")];
        if (eyes.length === 0) return;
        const vh = window.innerHeight;
        const measurements: Array<{ eye: SVGGElement; rect: DOMRect }> = [];
        for (const eye of eyes) {
          const svg = eye.ownerSVGElement;
          if (!svg) continue;
          const rect = svg.getBoundingClientRect();
          if (rect.width === 0 || rect.bottom < 0 || rect.top > vh) continue;
          measurements.push({ eye, rect });
        }
        for (const { eye, rect } of measurements) {
          const ox = Math.max(-2, Math.min(2, (px - (rect.left + rect.width / 2)) / 70));
          const oy = Math.max(-2, Math.min(2, (py - (rect.top + rect.height / 2)) / 90));
          eye.style.transform = `translate(${ox.toFixed(2)}px, ${oy.toFixed(2)}px)`;
        }
      };

      const tick = () => {
        raf = 0;
        if (document.hidden) return;

        if (pointerDirty) {
          pointerDirty = false;
          if (pointerActive) updateLogoEyes();
          else resetLogoEyes();
        }

        if (!visible) return;

        const p = tl.progress();
        syncInteractive(p);

        // Pause variable-font & tile repulsion loops during scroll scrub (p >= 0.04).
        if (!interactive) return;

        let keepRunning = false;

        if (charsSplit && (pointerActive || scrollDirty || charsModified)) {
          scrollDirty = false;
          const cr = copy.getBoundingClientRect();
          let anyNonBold = false;
          for (let i = 0; i < chars.length; i += 1) {
            const cx = cr.left + charOffsets[i].dx;
            const cy = cr.top + charOffsets[i].dy;
            const dist = pointerActive ? Math.hypot(px - cx, py - cy) : Infinity;
            const target = dist < 140 ? 200 + (600 * dist) / 140 : 800;
            const delta = target - weights[i];
            if (Math.abs(delta) < 0.25) {
              weights[i] = target;
            } else {
              weights[i] += delta * 0.15;
              keepRunning = true;
            }
            if (Math.abs(weights[i] - writtenWeights[i]) >= 0.2) {
              writtenWeights[i] = weights[i];
              chars[i].style.fontVariationSettings =
                weights[i] >= 799.8 ? "" : `"wght" ${weights[i].toFixed(1)}`;
            }
            if (writtenWeights[i] < 799.8) anyNonBold = true;
          }
          charsModified = anyNonBold;
        }

        if (pointerActive || quicks.some((q) => q.repelled)) {
          const tileRects = pointerActive ? tiles.map((tile) => tile.getBoundingClientRect()) : [];
          for (let i = 0; i < tiles.length; i += 1) {
            const drag = drags[i];
            if (drag?.isDragging || i === draggingIndex) continue;
            if (!pointerActive || i === hoveredIndex) {
              if (quicks[i].repelled) {
                quicks[i].x(0);
                quicks[i].y(0);
                quicks[i].repelled = false;
              }
              continue;
            }
            const r = tileRects[i];
            const dxr = px - (r.left + r.width / 2);
            const dyr = py - (r.top + r.height / 2);
            const dist = Math.hypot(dxr, dyr) || 1;
            if (dist < 170) {
              const f = (1 - dist / 170) * 40;
              quicks[i].x((-dxr / dist) * f);
              quicks[i].y((-dyr / dist) * f);
              quicks[i].repelled = true;
            } else if (quicks[i].repelled) {
              quicks[i].x(0);
              quicks[i].y(0);
              quicks[i].repelled = false;
            }
          }
        }

        if (keepRunning) {
          raf = window.requestAnimationFrame(tick);
        }
      };

      const scheduleFrame = () => {
        if (raf || document.hidden) return;
        raf = window.requestAnimationFrame(tick);
      };

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "+=150%",
          pin: true,
          scrub: true,
          refreshPriority: 7,
          onUpdate: (self) => {
            browser.style.setProperty("--skin", self.progress.toFixed(3));
            syncInteractive(self.progress);
            if (pointerActive && self.progress < 0.04) {
              scrollDirty = true;
              scheduleFrame();
            }
          },
          onLeave: () => {
            syncInteractive(1);
          },
          onEnterBack: () => {
            const p = tl.progress();
            syncInteractive(p);
            if (pointerActive && p < 0.04) {
              scrollDirty = true;
              scheduleFrame();
            }
          },
        },
      });

      tl.to(copy, { x: 0, y: 0, duration: 1, force3D: true }, 0);
      tl.to(h1, { color: SCROLLED_H1_COLOR, duration: 1 }, 0);
      tl.to([body, ctas], { autoAlpha: 0, duration: 0.55 }, 0);
      tl.to(chrome, { autoAlpha: 1, duration: 0.7 }, 0.15);

      tiles.forEach((tile, i) => {
        const slot = slots[i];
        tl.to(
          tile,
          {
            x: 0,
            y: 0,
            width: slot.width,
            height: slot.height,
            rotation: 0,
            duration: 1,
            force3D: true,
          },
          0,
        );
      });

      // Defer Draggable chunk load until first real pointer interaction inside #beranda.
      const detachDragTriggers = () => {
        section.removeEventListener("pointermove", ensureDraggable);
        section.removeEventListener("pointerdown", ensureDraggable);
      };

      const ensureDraggable = () => {
        if (draggableRequested || cancelled) return;
        draggableRequested = true;
        detachDragTriggers();
        void import("gsap/Draggable")
          .then(({ Draggable }) => {
            if (cancelled) return;
            gsap.registerPlugin(Draggable);
            drags = tiles
              .map((tile, i) => {
                const handle = tile.querySelector<HTMLElement>(".tile-drag");
                if (!handle) return null;
                const [d] = Draggable.create(handle, {
                  type: "x,y",
                  bounds: stage,
                  onPress() {
                    draggingIndex = i;
                  },
                  onRelease() {
                    if (draggingIndex === i) draggingIndex = -1;
                    const tw = gsap.to(handle, {
                      x: 0,
                      y: 0,
                      duration: 0.55,
                      ease: "back.out(1.7)",
                      onComplete: () => {
                        activeTweens.delete(tw);
                      },
                    });
                    activeTweens.add(tw);
                  },
                });
                if (!interactive) d.disable();
                return d as DragHandle;
              })
              .filter((d): d is DragHandle => d !== null);
          })
          .catch(() => {
            // Gracefully degrade if Draggable chunk fails to load.
          });
      };

      section.addEventListener("pointermove", ensureDraggable, { passive: true });
      section.addEventListener("pointerdown", ensureDraggable, { passive: true });

      const onVisibility = () => {
        if (document.hidden) {
          if (raf) {
            window.cancelAnimationFrame(raf);
            raf = 0;
          }
        }
        syncInteractive(tl.progress());
        if (!document.hidden && visible && pointerActive && interactive) {
          scheduleFrame();
        }
      };

      const observer = new IntersectionObserver(([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        if (!visible && raf) {
          window.cancelAnimationFrame(raf);
          raf = 0;
        }
        syncInteractive(tl.progress());
        if (visible && pointerActive && interactive) {
          scheduleFrame();
        }
      });
      observer.observe(stage);
      document.addEventListener("visibilitychange", onVisibility);

      const onPtr = (e: PointerEvent) => {
        px = e.clientX;
        py = e.clientY;
        pointerActive = true;
        pointerDirty = true;
        if (visible && interactive) {
          ensureCharsSplit();
        }
        scheduleFrame();
      };
      const onPtrLeave = () => {
        pointerActive = false;
        hoveredIndex = -1;
        pointerDirty = true;
        scheduleFrame();
      };
      window.addEventListener("pointermove", onPtr, { passive: true });
      document.documentElement.addEventListener("pointerleave", onPtrLeave);

      const tileHoverCleanups = tiles.map((tile, i) => {
        const onEnter = () => {
          hoveredIndex = i;
          scheduleFrame();
        };
        const onLeave = () => {
          if (hoveredIndex === i) {
            hoveredIndex = -1;
            scheduleFrame();
          }
        };
        tile.addEventListener("pointerenter", onEnter, { passive: true });
        tile.addEventListener("pointerleave", onLeave, { passive: true });
        return () => {
          tile.removeEventListener("pointerenter", onEnter);
          tile.removeEventListener("pointerleave", onLeave);
        };
      });

      const onTap = (e: Event) => {
        if (tl.progress() > 0.2) return;
        const dragEl = (e.currentTarget as HTMLElement).querySelector<HTMLElement>(".tile-drag");
        if (!dragEl) return;
        const tw = gsap.fromTo(
          dragEl,
          { scale: 0.96 },
          {
            scale: 1,
            duration: 0.3,
            ease: "back.out(2)",
            overwrite: "auto",
            onComplete: () => {
              activeTweens.delete(tw);
            },
          },
        );
        activeTweens.add(tw);
      };
      tiles.forEach((t) => t.addEventListener("pointerdown", onTap));

      const unregisterShot = registerShot("s2", () => {
        const st = tl.scrollTrigger;
        if (st) window.scrollTo(0, st.end);
      });

      return () => {
        cancelled = true;
        detachDragTriggers();
        section.classList.remove("hero-scrubbed", "hero-ready");
        unregisterShot();
        if (raf) window.cancelAnimationFrame(raf);
        observer.disconnect();
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("pointermove", onPtr);
        document.documentElement.removeEventListener("pointerleave", onPtrLeave);
        tileHoverCleanups.forEach((fn) => fn());
        tiles.forEach((t) => t.removeEventListener("pointerdown", onTap));
        activeTweens.forEach((tw) => tw.kill());
        activeTweens.clear();
        drags.forEach((d) => d.kill());
        drifts.forEach((d) => d.kill());
        resetLogoEyes();
        browser.style.removeProperty("--skin");
        restoreChars?.();
      };
    });

    mm.add("(max-width: 767px) and (prefers-reduced-motion: no-preference)", () => {
      const h1 = section.querySelector<HTMLElement>("h1");
      const body = section.querySelector<HTMLElement>(".hero-body");
      const ctas = section.querySelector<HTMLElement>(".hero-ctas");
      const browser = section.querySelector<HTMLElement>(".browser");
      const grid = section.querySelector<HTMLElement>(".browser-grid");
      const tiles = ORDER.map((id) => section.querySelector<HTMLElement>(`.tile[data-id="${id}"]`)).filter(
        (el): el is HTMLElement => el !== null,
      );
      if (!h1 || !body || !ctas || !browser || !grid || tiles.length !== ORDER.length) {
        return;
      }

      const measureBoxes = () => {
        const prevTransforms = tiles.map((el) => el.style.transform);
        tiles.forEach((el) => {
          el.style.transform = "none";
        });
        const g = grid.getBoundingClientRect();
        const boxes = tiles.map((el) => {
          const r = el.getBoundingClientRect();
          return {
            left: r.left - g.left,
            top: r.top - g.top,
            width: r.width,
            height: r.height,
          };
        });
        tiles.forEach((el, i) => {
          el.style.transform = prevTransforms[i];
        });
        return boxes;
      };

      const start = measureBoxes();
      const clusterH = browser.offsetHeight;
      const headH = h1.getBoundingClientRect().height;
      const bodyH = body.offsetHeight;
      const ctasH = ctas.offsetHeight;
      const endH = Math.max(360, Math.min(540, window.innerHeight - 96 - headH - 20));
      browser.style.setProperty("--end-h", `${endH}px`);
      browser.classList.add("phone");
      const slots = measureBoxes();
      browser.classList.remove("phone");

      gsap.set(browser, { height: clusterH });
      gsap.set([body, ctas], { overflow: "hidden" });
      gsap.set(body, { height: bodyH });
      gsap.set(ctas, { height: ctasH });
      tiles.forEach((tile, i) => {
        gsap.set(tile, {
          position: "absolute",
          gridArea: "auto",
          zIndex: 2,
          left: slots[i].left,
          top: slots[i].top,
          x: start[i].left - slots[i].left,
          y: start[i].top - slots[i].top,
          width: start[i].width,
          height: start[i].height,
          rotation: MOBILE_ROTS[i],
          force3D: true,
        });
      });
      browser.style.setProperty("--skin", "0");

      let driftsPaused = false;
      const drifts = tiles
        .map((tile, i) => {
          const driftEl = tile.querySelector<HTMLElement>(".drift");
          if (!driftEl) return null;
          return gsap.to(driftEl, {
            y: i % 2 === 0 ? 5 : -5,
            duration: 3.6 + (i % 3) * 0.4,
            yoyo: true,
            repeat: -1,
            ease: "sine.inOut",
            force3D: true,
          });
        })
        .filter((tw): tw is GsapTween => tw !== null);

      const syncDrifts = (shouldPause: boolean) => {
        if (shouldPause === driftsPaused) return;
        driftsPaused = shouldPause;
        drifts.forEach((d) => (driftsPaused ? d.pause() : d.resume()));
      };

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "+=140%",
          pin: true,
          scrub: true,
          refreshPriority: 7,
          onUpdate: (self) => {
            browser.style.setProperty("--skin", self.progress.toFixed(3));
            syncDrifts(self.progress > 0.04 || document.hidden);
          },
        },
      });
      tl.to(browser, { height: endH, duration: 1 }, 0);
      tl.to(h1, { color: SCROLLED_H1_COLOR, duration: 1 }, 0);
      tl.to([body, ctas], { autoAlpha: 0, height: 0, marginTop: 0, duration: 0.22 }, 0);
      tiles.forEach((tile, i) => {
        tl.to(
          tile,
          {
            x: 0,
            y: 0,
            width: slots[i].width,
            height: slots[i].height,
            rotation: 0,
            duration: 1,
            force3D: true,
          },
          0,
        );
      });

      const onVisibility = () => {
        syncDrifts(tl.progress() > 0.04 || document.hidden);
      };
      document.addEventListener("visibilitychange", onVisibility);

      const activeTweens = new Set<GsapTween>();
      const onTap = (e: Event) => {
        const drag = (e.currentTarget as HTMLElement).querySelector<HTMLElement>(".tile-drag");
        if (!drag || tl.progress() > 0.2) return;
        const tw = gsap.fromTo(
          drag,
          { scale: 0.96 },
          {
            scale: 1,
            duration: 0.3,
            ease: "back.out(2)",
            overwrite: "auto",
            onComplete: () => {
              activeTweens.delete(tw);
            },
          },
        );
        activeTweens.add(tw);
      };
      tiles.forEach((t) => t.addEventListener("pointerdown", onTap));

      const unregisterShot = registerShot("s2", () => {
        const st = tl.scrollTrigger;
        if (st) window.scrollTo(0, st.end);
      });

      return () => {
        unregisterShot();
        document.removeEventListener("visibilitychange", onVisibility);
        tiles.forEach((t) => t.removeEventListener("pointerdown", onTap));
        activeTweens.forEach((tw) => tw.kill());
        activeTweens.clear();
        drifts.forEach((d) => d.kill());
        browser.style.removeProperty("--skin");
        browser.style.removeProperty("--end-h");
      };
    });
  };

  build();

  const onResize = () => {
    const nextWidth = window.innerWidth;
    if (Math.abs(nextWidth - lastWidth) <= 1) return;
    lastWidth = nextWidth;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      build();
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    }, 150);
  };
  window.addEventListener("resize", onResize, { passive: true });

  return () => {
    window.clearTimeout(resizeTimer);
    window.removeEventListener("resize", onResize);
    mm?.revert();
  };
}
