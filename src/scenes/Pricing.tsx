import { useLayoutEffect, useRef } from "react";
import { scheduleGsapScene } from "../scheduleScene";
import { registerShot, planWhatsApp } from "../shots";

const PLANS = [
  {
    id: "landing",
    name: "Landing Page",
    price: "Rp 800rb",
    cta: "Pilih Landing Page",
    features: ["1 halaman fokus penawaran", "Desain responsif", "Tombol WhatsApp", "Revisi 2 kali", "Pengerjaan 7–14 hari"],
  },
  {
    id: "compro",
    name: "Company Profile",
    price: "Rp 1jt",
    cta: "Pilih Company Profile",
    popular: true,
    features: ["Hingga 5 halaman", "Profil bisnis lengkap", "Desain custom", "Formulir & WhatsApp", "Revisi 3 kali", "Pengerjaan 7–14 hari"],
  },
  {
    id: "redesign",
    name: "Redesign Halaman",
    price: "Rp 800rb",
    cta: "Pilih Redesign Halaman",
    features: ["Tampilan baru halaman utama", "Struktur halaman tetap", "Desain lebih modern", "Tampilan mobile diperbaiki", "Revisi 2 kali"],
  },
];

export function Pricing() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    return scheduleGsapScene(5, ({ gsap, ScrollTrigger }) => {
      const cards = [...section.querySelectorAll<HTMLElement>(".hanger")];
      const mm = gsap.matchMedia();
      mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        type GsapAnim = ReturnType<typeof gsap.to> | ReturnType<typeof gsap.timeline>;
        const delayed: ReturnType<typeof gsap.delayedCall>[] = [];
        const activeAnims = new Set<GsapAnim>();

        const track = <T extends GsapAnim>(anim: T): T => {
          activeAnims.add(anim);
          anim.eventCallback("onComplete", () => activeAnims.delete(anim));
          return anim;
        };

        const shake = (card: HTMLElement) => {
          track(
            gsap
              .timeline({ defaults: { overwrite: "auto", transformOrigin: "top center" } })
              .to(card, { rotation: -1.35, duration: 0.14, ease: "power1.out" })
              .to(card, { rotation: 0.55, duration: 0.18, ease: "sine.inOut" })
              .to(card, { rotation: 0, duration: 0.34, ease: "elastic.out(1, 0.55)" }),
          );
        };

        const st = ScrollTrigger.create({
          trigger: section,
          start: "top 70%",
          once: true,
          refreshPriority: 2,
          onEnter: () => {
            cards.forEach((card, i) => {
              delayed.push(gsap.delayedCall(i * 0.07, () => shake(card)));
            });
          },
        });

        const enter = (card: HTMLElement) => () => shake(card);
        const leave = (card: HTMLElement) => () => {
          track(gsap.to(card, { rotation: 0, y: 0, duration: 0.22, ease: "power2.out", overwrite: "auto" }));
        };
        const offs = cards.map((card) => {
          const on = enter(card);
          const off = leave(card);
          card.addEventListener("pointerenter", on);
          card.addEventListener("pointerleave", off);
          return () => {
            card.removeEventListener("pointerenter", on);
            card.removeEventListener("pointerleave", off);
          };
        });

        const unregister = registerShot("s7", () => {
          gsap.set(cards, { rotation: 0, y: 0 });
          window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY - 10);
        });

        return () => {
          unregister?.();
          st.kill();
          delayed.forEach((dc) => dc.kill());
          activeAnims.forEach((t) => t.kill());
          activeAnims.clear();
          offs.forEach((fn) => fn());
        };
      });
      return () => mm.revert();
    });
  }, []);

  return (
    <section className="pricing" id="harga" ref={root}>
      <div className="pricing-inner">
        <div className="price-head">
          <h2>
            Pilih paket yang pas
            <br />
            untuk bisnismu.
          </h2>
          <p>Harga sekali bayar, ditulis dari awal supaya tidak ada biaya tersembunyi.</p>
        </div>
        <div className="price-rail" aria-hidden="true" />
        <div className="price-row">
          {PLANS.map((plan) => (
            <article className={`hanger${plan.popular ? " popular" : ""}`} key={plan.id}>
              <span className="ring" aria-hidden="true" />
              <div className="pcard">
                {plan.popular ? <span className="badge">Paling diminati</span> : null}
                <h3>{plan.name}</h3>
                <p className="price">{plan.price}</p>
                <ul>
                  {plan.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <a
                  className={`btn btn-plan${plan.popular ? "" : " btn-primary"}`}
                  href={planWhatsApp(plan.name, plan.price)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {plan.cta}
                  <span className="sr-only"> (buka di tab baru)</span>
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
