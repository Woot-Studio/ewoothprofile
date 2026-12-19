import { getLoadedScrollTrigger, loadGsap, type GsapBundle } from "./gsap-loader";
import { prefersReducedMotion, runShot, shot } from "./shots";

type Teardown = (() => void) | void;
type SetupResult = Teardown | Promise<Teardown>;

type Entry = {
  slot: number;
  setup: (deps: GsapBundle) => SetupResult;
  cancelled: boolean;
  mounted: boolean;
  teardown?: () => void;
};

type MobileScrollAnchor = {
  el: HTMLElement;
  frac: number;
};

const MOBILE_TRIGGER_EVENTS = [
  "scroll",
  "touchstart",
  "pointerdown",
  "wheel",
  "keydown",
  "resize",
] as const;

// Capture viewport width at module init (before React mutates DOM) to avoid post-mount forced reflow.
let cachedViewportWidth = typeof window !== "undefined" ? window.innerWidth : 1280;

if (typeof window !== "undefined") {
  window.addEventListener(
    "resize",
    () => {
      cachedViewportWidth = window.innerWidth;
    },
    { passive: true },
  );
}

export function getViewportWidth(): number {
  return cachedViewportWidth;
}

const queue: Entry[] = [];
const readyWaiters = new Set<() => void>();
let loadedBundle: GsapBundle | null = null;
let initialDrainDone = false;
let introFinished = false;
let manualTriggered = false;
let mobileListenersAttached = false;
let initialMobileWidth = 0;
let mobileScrollAnchor: MobileScrollAnchor | null = null;

let bootstrapRafId = 0;
let bootstrapTimerId = 0;
let drainRafId = 0;
let drainTimerId = 0;
let loadingGsap = false;
let running = false;

let refreshRafId = 0;
let refreshTimerId = 0;
let refreshPending = false;

function isMobileViewport(): boolean {
  return cachedViewportWidth < 768;
}

function resolveReadyWaiters(): void {
  if (readyWaiters.size === 0) return;
  const waiters = [...readyWaiters];
  readyWaiters.clear();
  for (const fn of waiters) {
    fn();
  }
}

function captureMobileScrollAnchor(): void {
  if (typeof window === "undefined" || window.scrollY <= 50 || mobileScrollAnchor) return;
  const sections = [...document.querySelectorAll<HTMLElement>("main > section")];
  const vh = window.innerHeight || 1;
  const sy = window.scrollY;
  let chosen: HTMLElement | null = null;
  let bestVisible = -1;

  for (const sec of sections) {
    const r = sec.getBoundingClientRect();
    const visible = Math.min(r.bottom, vh) - Math.max(r.top, 0);
    if (visible > bestVisible) {
      bestVisible = visible;
      chosen = sec;
    }
  }
  if (!chosen) return;

  const rect = chosen.getBoundingClientRect();
  const top = rect.top + sy;
  const scrollable = Math.max(0, chosen.offsetHeight - vh);
  const frac = scrollable > 0 ? Math.max(0, Math.min(1, (sy - top) / scrollable)) : 0;
  mobileScrollAnchor = { el: chosen, frac };
}

function restoreMobileScrollAnchor(): void {
  const anchor = mobileScrollAnchor;
  mobileScrollAnchor = null;
  if (!anchor || typeof window === "undefined") return;
  if (!anchor.el.isConnected) return;

  const vh = window.innerHeight || 1;
  const rect = anchor.el.getBoundingClientRect();
  const top = rect.top + window.scrollY;
  const scrollable = Math.max(0, anchor.el.offsetHeight - vh);
  const targetY = Math.max(0, Math.round(top + scrollable * anchor.frac));

  if (Math.abs(targetY - window.scrollY) > 2) {
    window.scrollTo({ top: targetY, behavior: "instant" });
    getLoadedScrollTrigger()?.update();
  }
}

function detachMobileTriggers(): void {
  if (!mobileListenersAttached || typeof window === "undefined") return;
  mobileListenersAttached = false;
  for (const evt of MOBILE_TRIGGER_EVENTS) {
    window.removeEventListener(evt, onMobileTrigger);
  }
}

function onMobileTrigger(evt: Event): void {
  if (evt.type === "resize") {
    const nextW = window.innerWidth;
    cachedViewportWidth = nextW;
    if (Math.abs(nextW - initialMobileWidth) <= 1) {
      return;
    }
  }
  if (evt.type === "scroll") {
    captureMobileScrollAnchor();
  }
  triggerGsapNow();
}

function attachMobileTriggers(): void {
  if (mobileListenersAttached || typeof window === "undefined") return;
  mobileListenersAttached = true;
  initialMobileWidth = cachedViewportWidth;
  for (const evt of MOBILE_TRIGGER_EVENTS) {
    window.addEventListener(evt, onMobileTrigger, { passive: true });
  }
}

function flushRefreshNow(): void {
  const ScrollTrigger = getLoadedScrollTrigger();
  if (!ScrollTrigger) {
    refreshPending = true;
    return;
  }
  refreshPending = false;
  ScrollTrigger.sort();
  ScrollTrigger.refresh();
  restoreMobileScrollAnchor();
  runShot();
  if (queue.length === 0 && !running && !loadingGsap) {
    initialDrainDone = true;
    resolveReadyWaiters();
  }
}

function scheduleRefreshDrain(): void {
  if (refreshRafId || refreshTimerId) return;
  refreshRafId = window.requestAnimationFrame(() => {
    refreshRafId = 0;
    refreshTimerId = window.setTimeout(() => {
      refreshTimerId = 0;
      if (queue.length > 0 || running || loadingGsap) {
        refreshPending = true;
        return;
      }
      flushRefreshNow();
    }, 0);
  });
}

export function requestRefresh(): void {
  if (typeof window === "undefined") return;
  if (!getLoadedScrollTrigger()) {
    refreshPending = true;
    return;
  }
  if (shot) {
    flushRefreshNow();
    return;
  }
  refreshPending = true;
  if (queue.length > 0 || running || loadingGsap) return;
  scheduleRefreshDrain();
}

function scheduleDrainSlice(): void {
  if (drainRafId || drainTimerId || !loadedBundle) return;
  if (isMobileViewport() || readyWaiters.size > 0) {
    drainTimerId = window.setTimeout(() => {
      drainTimerId = 0;
      drainOne();
    }, 0);
    return;
  }
  // Yield an animation frame + macrotask between desktop scenes so no >50ms Long Tasks stack.
  drainRafId = window.requestAnimationFrame(() => {
    drainRafId = 0;
    drainTimerId = window.setTimeout(() => {
      drainTimerId = 0;
      drainOne();
    }, 0);
  });
}

function finishEntryDrain(): void {
  while (queue.length > 0 && queue[0].cancelled) {
    queue.shift();
  }

  if (queue.length > 0) {
    if (shot) {
      drainOne();
    } else {
      scheduleDrainSlice();
    }
  } else {
    refreshPending = true;
    if (shot || readyWaiters.size > 0) {
      flushRefreshNow();
    } else {
      scheduleRefreshDrain();
    }
  }
}

function drainOne(): void {
  if (running || !loadedBundle) return;

  while (queue.length > 0 && queue[0].cancelled) {
    queue.shift();
  }

  const entry = queue.shift();
  if (!entry) {
    if (refreshPending) {
      if (shot || readyWaiters.size > 0) flushRefreshNow();
      else scheduleRefreshDrain();
    } else if (!loadingGsap) {
      initialDrainDone = true;
      resolveReadyWaiters();
    }
    return;
  }

  running = true;
  let result: SetupResult;
  try {
    result = entry.setup(loadedBundle);
  } catch {
    running = false;
    finishEntryDrain();
    return;
  }

  const finalize = (cleanup: Teardown) => {
    entry.mounted = true;
    if (typeof cleanup === "function") {
      entry.teardown = cleanup;
    }
    if (entry.cancelled) {
      entry.teardown?.();
      entry.teardown = undefined;
    }
    running = false;
    finishEntryDrain();
  };

  if (result && typeof (result as Promise<Teardown>).then === "function") {
    void (result as Promise<Teardown>).then(
      (cleanup) => finalize(cleanup),
      () => {
        running = false;
        finishEntryDrain();
      },
    );
  } else {
    finalize(result as Teardown);
  }
}

function beginGsapLoad(): void {
  detachMobileTriggers();
  if (loadedBundle) {
    if (shot) drainOne();
    else scheduleDrainSlice();
    return;
  }
  if (loadingGsap) return;
  loadingGsap = true;
  void loadGsap()
    .then((bundle) => {
      loadedBundle = bundle;
      loadingGsap = false;
      if (queue.length === 0) {
        if (refreshPending) {
          if (readyWaiters.size > 0) flushRefreshNow();
          else scheduleRefreshDrain();
        } else {
          initialDrainDone = true;
          resolveReadyWaiters();
        }
        return;
      }
      if (shot) {
        drainOne();
      } else {
        scheduleDrainSlice();
      }
    })
    .catch(() => {
      loadingGsap = false;
      resolveReadyWaiters();
    });
}

function scheduleBootstrap(): void {
  if (loadedBundle) {
    if (shot) drainOne();
    else scheduleDrainSlice();
    return;
  }
  if (loadingGsap || bootstrapRafId || bootstrapTimerId) return;

  if (shot) {
    beginGsapLoad();
    return;
  }

  if (isMobileViewport()) {
    // Avoid reading window.scrollY synchronously post-mount (forces layout flush).
    if (manualTriggered || Boolean(window.location.hash)) {
      beginGsapLoad();
    } else {
      attachMobileTriggers();
    }
    return;
  }

  // Desktop: wait until Intro finishes (never contend with Intro morph), then yield past paint.
  if (!introFinished && !manualTriggered) return;

  bootstrapRafId = window.requestAnimationFrame(() => {
    bootstrapRafId = 0;
    bootstrapTimerId = window.setTimeout(() => {
      bootstrapTimerId = 0;
      if (queue.length === 0) return;
      beginGsapLoad();
    }, 0);
  });
}

export function notifyIntroDone(): void {
  introFinished = true;
  if (queue.length > 0 && !isMobileViewport()) {
    scheduleBootstrap();
  }
}

export function triggerGsapNow(): void {
  if (typeof window === "undefined") return;
  manualTriggered = true;
  detachMobileTriggers();
  if (queue.length > 0 || !loadedBundle) {
    beginGsapLoad();
  }
}

export function whenGsapReady(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (prefersReducedMotion()) return Promise.resolve();
  if (initialDrainDone && queue.length === 0 && !running && !loadingGsap && !refreshPending) {
    return Promise.resolve();
  }

  triggerGsapNow();

  if (loadedBundle && queue.length === 0 && !running && !loadingGsap) {
    if (refreshPending) flushRefreshNow();
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(fallbackTimer);
      readyWaiters.delete(done);
      resolve();
    };
    const fallbackTimer = window.setTimeout(done, 2500);
    readyWaiters.add(done);
  });
}

export function scheduleGsapScene(
  slot: number,
  setup: (deps: GsapBundle) => SetupResult,
): () => void {
  if (typeof window === "undefined") return () => {};

  const entry: Entry = {
    slot,
    setup,
    cancelled: false,
    mounted: false,
  };

  let idx = queue.length;
  while (idx > 0 && queue[idx - 1].slot > slot) {
    idx -= 1;
  }
  queue.splice(idx, 0, entry);

  scheduleBootstrap();

  return () => {
    entry.cancelled = true;
    const pos = queue.indexOf(entry);
    if (pos !== -1) {
      queue.splice(pos, 1);
    }
    if (entry.mounted) {
      entry.teardown?.();
      entry.teardown = undefined;
    }
    if (queue.length === 0 && !running) {
      detachMobileTriggers();
      if (bootstrapRafId) {
        window.cancelAnimationFrame(bootstrapRafId);
        bootstrapRafId = 0;
      }
      if (bootstrapTimerId) {
        window.clearTimeout(bootstrapTimerId);
        bootstrapTimerId = 0;
      }
      if (drainRafId) {
        window.cancelAnimationFrame(drainRafId);
        drainRafId = 0;
      }
      if (drainTimerId) {
        window.clearTimeout(drainTimerId);
        drainTimerId = 0;
      }
    }
  };
}
