import { useEffect, useRef, type MouseEvent } from "react";
import { WA } from "../constants";
import { scheduleGsapScene } from "../scheduleScene";
import { scrollToSection } from "../scrollNav";

const ORDER = ["nav", "hero", "price", "form", "lines", "mini", "wa"] as const;
type TileId = (typeof ORDER)[number];

function Art({ id }: { id: TileId }) {
  if (id === "nav") {
    return (
      <div className="art art-nav">
        <span className="dash" />
        <span className="rule" />
        <span className="pill-dot" />
      </div>
    );
  }
  if (id === "hero") {
    return (
      <div className="art art-hero">
        <span className="ln a" />
        <span className="ln b" />
        <span className="ln c" />
        <span className="pill-dot" />
      </div>
    );
  }
  if (id === "price") {
    return (
      <div className="art art-price">
        <small>Company Profile</small>
        <strong>Rp 1jt</strong>
        <span className="rule" />
      </div>
    );
  }
  if (id === "wa") {
    return <div className="art art-wa">Chat via WhatsApp</div>;
  }
  if (id === "mini") {
    return (
      <div className="art art-mini">
        <small>Ewooth Studio</small>
        <strong>
          Wujudkan
          <br />
          Website Impian
          <br />
          untuk Bisnismu
        </strong>
        <span className="pill-dot" />
      </div>
    );
  }
  if (id === "form") {
    return (
      <div className="art art-form">
        <small>Nama bisnis</small>
        <span className="field" />
        <span className="pill-dot" />
      </div>
    );
  }
  return (
    <div className="art art-lines">
      <span className="bar" />
      <span className="rule" />
      <span className="rule short" />
      <span className="rule" />
    </div>
  );
}

export function Hero() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = root.current;
    if (!section) return;

    let active = true;
    const cancel = scheduleGsapScene(0, async (deps) => {
      const { mountHeroMotion } = await import("./heroMotion");
      if (!active || !section.isConnected) return;
      return mountHeroMotion(section, deps);
    });

    return () => {
      active = false;
      cancel();
    };
  }, []);

  const onPortfolioClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    void scrollToSection("#portofolio");
  };

  return (
    <section className="hero" id="beranda" ref={root}>
      <div className="stage">
        <div className="copy">
          <h1 aria-label="Wujudkan website impian untuk bisnismu.">
            <span className="desk-lines" aria-hidden="true">
              <span className="ln">Wujudkan website impian</span>
              <span className="ln">untuk bisnismu.</span>
            </span>
            <span className="mob-lines" aria-hidden="true">
              <span className="ln">Wujudkan website</span>
              <span className="ln">impian untuk</span>
              <span className="ln">bisnismu.</span>
            </span>
          </h1>
          <p className="hero-body">
            Kami bantu UMKM dan bisnis lokal punya website profesional yang cepat, mudah dikelola, dan harganya jelas.
            Pengerjaan 7–14 hari kerja.
          </p>
          <div className="hero-ctas">
            <a className="btn btn-primary" href={WA} target="_blank" rel="noopener noreferrer">
              Konsultasi Gratis
              <span className="sr-only"> (buka di tab baru)</span>
            </a>
            <a className="btn btn-ghost" href="#portofolio" onClick={onPortfolioClick}>
              Lihat Portofolio
            </a>
          </div>
        </div>

        <div className="browser" aria-hidden="true">
          <div className="browser-chrome">
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
            <span className="addr" />
          </div>
          <div className="browser-grid">
            {ORDER.map((id) => (
              <div className={`tile tile-${id}`} data-id={id} key={id}>
                <div className="tile-drag">
                  <div className="drift">
                    <Art id={id} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
