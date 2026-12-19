import { getLoadedScrollTrigger } from "./gsap-loader";
import { whenGsapReady } from "./scheduleScene";
import { prefersReducedMotion } from "./shots";

let navSeq = 0;

export type ScrollToSectionOptions = {
  focusTarget?: boolean;
};

export async function scrollToSection(
  href: string,
  opts?: ScrollToSectionOptions,
): Promise<void> {
  if (typeof window === "undefined" || !href.startsWith("#")) return;
  const el = document.querySelector<HTMLElement>(href);
  if (!el) return;

  const seq = ++navSeq;
  const shouldFocus = opts?.focusTarget !== false;

  if (window.location.hash !== href) {
    window.history.pushState(null, "", href);
  }

  let y = 0;
  if (href !== "#beranda") {
    await whenGsapReady();
    if (seq !== navSeq || !el.isConnected) return;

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

  const reduce = prefersReducedMotion();
  window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });

  if (shouldFocus) {
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  }
}
