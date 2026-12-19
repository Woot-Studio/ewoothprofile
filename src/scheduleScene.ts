import { ScrollTrigger } from "./gsap-setup";
import { runShot, shot } from "./shots";

type Teardown = (() => void) | void;

type Entry = {
  slot: number;
  setup: () => Teardown;
  cancelled: boolean;
  mounted: boolean;
  teardown?: () => void;
};

const queue: Entry[] = [];
let rafId = 0;
let timerId = 0;
let running = false;
let lastSlot = -1;

let refreshRafId = 0;
let refreshTimerId = 0;
let refreshPending = false;

function flushRefreshNow(): void {
  refreshPending = false;
  ScrollTrigger.sort();
  ScrollTrigger.refresh();
  runShot();
}

function scheduleRefreshDrain(): void {
  if (refreshRafId || refreshTimerId) return;
  refreshRafId = window.requestAnimationFrame(() => {
    refreshRafId = 0;
    refreshTimerId = window.setTimeout(() => {
      refreshTimerId = 0;
      if (queue.length > 0 || running) {
        refreshPending = true;
        return;
      }
      flushRefreshNow();
    }, 0);
  });
}

export function requestRefresh(): void {
  if (typeof window === "undefined") return;
  if (shot) {
    flushRefreshNow();
    return;
  }
  refreshPending = true;
  if (queue.length > 0 || running) return;
  scheduleRefreshDrain();
}

function scheduleNext(waitFrame: boolean): void {
  if (rafId || timerId) return;
  if (waitFrame) {
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      timerId = window.setTimeout(() => {
        timerId = 0;
        drainOne();
      }, 0);
    });
  } else {
    timerId = window.setTimeout(() => {
      timerId = 0;
      drainOne();
    }, 0);
  }
}

function drainOne(): void {
  if (running) return;
  while (queue.length > 0 && queue[0].cancelled) {
    queue.shift();
  }

  const entry = queue.shift();
  if (!entry) {
    lastSlot = -1;
    if (refreshPending) {
      scheduleRefreshDrain();
    }
    return;
  }

  running = true;
  try {
    const cleanup = entry.setup();
    entry.mounted = true;
    if (typeof cleanup === "function") {
      entry.teardown = cleanup;
    }
    if (entry.cancelled) {
      entry.teardown?.();
      entry.teardown = undefined;
    }
  } finally {
    running = false;
  }

  while (queue.length > 0 && queue[0].cancelled) {
    queue.shift();
  }

  if (queue.length > 0) {
    const crossSlot = queue[0].slot !== entry.slot;
    lastSlot = entry.slot;
    scheduleNext(crossSlot);
  } else {
    lastSlot = -1;
    refreshPending = true;
    scheduleRefreshDrain();
  }
}

export function scheduleBelowFold(slot: number, setup: () => Teardown): () => void {
  if (typeof window === "undefined") return () => {};
  if (shot) {
    const cleanup = setup();
    return () => {
      if (typeof cleanup === "function") cleanup();
    };
  }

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

  if (!running && !rafId && !timerId) {
    scheduleNext(lastSlot === -1 || queue[0].slot !== lastSlot);
  }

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
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (timerId) {
        window.clearTimeout(timerId);
        timerId = 0;
      }
      lastSlot = -1;
    }
  };
}
