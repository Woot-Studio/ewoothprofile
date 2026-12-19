const hasWindow = typeof window !== "undefined";
const q = new URLSearchParams(hasWindow ? window.location.search : "");

export function prefersReducedMotion(): boolean {
  return hasWindow && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export const shot = q.get("shot");
export const skipIntro = q.has("nointro") || !!shot || q.has("reduce") || prefersReducedMotion();

const shots = new Map<string, () => void>();

export function registerShot(id: string, fn: () => void): () => void {
  shots.set(id, fn);
  return () => {
    if (shots.get(id) === fn) {
      shots.delete(id);
    }
  };
}

export function runShot(): void {
  if (!shot) return;
  const fn = shots.get(shot);
  fn?.();
}

export { MAIL, planWhatsApp, WA, whatsappLink } from "./constants";
