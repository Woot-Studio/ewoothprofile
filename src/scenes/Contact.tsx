import { useLayoutEffect, useRef } from "react";
import { Logo } from "../components/Logo";
import { scheduleGsapScene } from "../scheduleScene";
import { MAIL, registerShot, WA } from "../shots";

export function Contact() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    return scheduleGsapScene(7, ({ gsap }) => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const logo = section.querySelector<HTMLElement>(".contact-logo");
        const bits = section.querySelectorAll<HTMLElement>(".rise");
        const wa = section.querySelector<HTMLElement>(".cta-wa");
        type GsapTween = ReturnType<typeof gsap.fromTo>;
        let elasticTween: GsapTween | null = null;
        let swingTween: GsapTween | null = null;

        const tl = gsap.timeline({
          paused: true,
          scrollTrigger: {
            trigger: section,
            start: "top 68%",
            toggleActions: "play none none reverse",
            refreshPriority: 0,
          },
        });
        if (logo) tl.from(logo, { y: -70, scale: 0.28, autoAlpha: 0, duration: 0.9, ease: "expo.inOut" });
        tl.from(bits, { y: 24, autoAlpha: 0, stagger: 0.06, duration: 0.45, ease: "power3.out" }, 0.28);
        tl.add(() => {
          if (tl.reversed()) return;
          const tag = section.querySelector(".logo-tag");
          if (!tag) return;
          elasticTween?.kill();
          elasticTween = gsap.fromTo(
            tag,
            { rotation: 10, svgOrigin: "166 275" },
            { rotation: 0, duration: 1.1, ease: "elastic.out(1, 0.45)", svgOrigin: "166 275" },
          );
        }, 0.85);

        const swing = () => {
          const tag = section.querySelector(".logo-tag");
          if (!tag) return;
          swingTween?.kill();
          swingTween = gsap.fromTo(
            tag,
            { rotation: -12, svgOrigin: "166 275" },
            { rotation: 0, duration: 0.5, ease: "back.out(1.7)", svgOrigin: "166 275" },
          );
        };
        wa?.addEventListener("pointerenter", swing);

        const unregister = registerShot("s9", () => {
          tl.progress(1).pause();
          window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY);
        });

        return () => {
          unregister?.();
          wa?.removeEventListener("pointerenter", swing);
          elasticTween?.kill();
          swingTween?.kill();
        };
      });

      return () => mm.revert();
    });
  }, []);

  return (
    <section className="contact" id="kontak" ref={root}>
      <div className="contact-inner">
        <div className="contact-logo">
          <Logo size={148} decorative />
        </div>
        <h2 className="rise">
          Ceritakan kebutuhan
          <br />
          websitemu.
        </h2>
        <p className="rise lead">Konsultasi gratis, tanpa komitmen. Kami bantu dari konsep sampai website siap dipakai.</p>
        <div className="rise contact-ctas">
          <a className="btn btn-primary cta-wa" href={WA} target="_blank" rel="noopener noreferrer">
            Chat via WhatsApp
            <span className="sr-only"> (buka di tab baru)</span>
          </a>
          <a className="btn btn-ghost" href={MAIL}>
            Kirim Email
          </a>
        </div>
        <ul className="rise contact-list">
          <li>
            <small>Email</small>
            <a href={MAIL}>ewoothstudio@gmail.com</a>
          </li>
          <li>
            <small>WhatsApp</small>
            <a href={WA} target="_blank" rel="noopener noreferrer">
              +62 881-0806-64997
              <span className="sr-only"> (buka di tab baru)</span>
            </a>
          </li>
          <li>
            <small>Instagram</small>
            <a href="https://instagram.com/ewoothstudio" target="_blank" rel="noopener noreferrer">
              @ewoothstudio
              <span className="sr-only"> (buka di tab baru)</span>
            </a>
          </li>
        </ul>
      </div>
    </section>
  );
}

export function Footer({ inert = false }: { inert?: boolean }) {
  return (
    <footer className="footer" inert={inert}>
      <span>© 2026 Ewooth Studio. Hak cipta dilindungi.</span>
      <span>Kami bantu bisnis lokal tampil lebih meyakinkan di internet.</span>
    </footer>
  );
}
