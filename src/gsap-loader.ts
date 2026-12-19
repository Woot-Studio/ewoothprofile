export type GsapBundle = {
  gsap: typeof import("gsap").default;
  ScrollTrigger: typeof import("gsap/ScrollTrigger").ScrollTrigger;
};

let bundlePromise: Promise<GsapBundle> | null = null;
let loadedScrollTrigger: GsapBundle["ScrollTrigger"] | null = null;

export function getLoadedScrollTrigger(): GsapBundle["ScrollTrigger"] | null {
  return loadedScrollTrigger;
}

export function loadGsap(): Promise<GsapBundle> {
  if (!bundlePromise) {
    bundlePromise = Promise.all([import("gsap"), import("gsap/ScrollTrigger")])
      .then(([{ default: gsap }, { ScrollTrigger }]) => {
        gsap.registerPlugin(ScrollTrigger);
        ScrollTrigger.config({ ignoreMobileResize: true });
        loadedScrollTrigger = ScrollTrigger;
        return { gsap, ScrollTrigger };
      })
      .catch((err) => {
        bundlePromise = null;
        throw err;
      });
  }
  return bundlePromise;
}
