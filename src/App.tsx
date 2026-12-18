import { useCallback, useLayoutEffect, useState } from "react";
import { ScrollTrigger } from "./gsap-setup";
import { prefersReducedMotion, runShot, skipIntro } from "./shots";
import { Header } from "./components/Header";
import { Intro } from "./components/Intro";
import { Hero } from "./scenes/Hero";
import { Devices } from "./scenes/Devices";
import { Progress } from "./scenes/Progress";
import { Support } from "./scenes/Support";
import { Services } from "./scenes/Services";
import { Pricing } from "./scenes/Pricing";
import { Work } from "./scenes/Work";
import { Contact, Footer } from "./scenes/Contact";

export function App() {
  const [introDone, setIntroDone] = useState(() => skipIntro || prefersReducedMotion());
  const handleIntroDone = useCallback(() => setIntroDone(true), []);

  useLayoutEffect(() => {
    let disposed = false;
    let rafId = 0;

    const flush = () => {
      rafId = 0;
      if (disposed) return;
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
      runShot();
    };

    const schedule = () => {
      if (disposed || rafId) return;
      rafId = window.requestAnimationFrame(flush);
    };

    flush();
    document.fonts?.ready.then(schedule);
    window.addEventListener("load", schedule);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("load", schedule);
    };
  }, []);

  return (
    <>
      <a className="skip" href="#main-content" inert={!introDone}>
        Langsung ke isi
      </a>
      {!introDone ? <Intro onDone={handleIntroDone} /> : null}
      <Header waiting={!introDone} />
      <main id="main-content" tabIndex={-1} inert={!introDone}>
        <Hero />
        <Devices />
        <Progress />
        <Support />
        <Services />
        <Pricing />
        <Work />
        <Contact />
      </main>
      <Footer inert={!introDone} />
    </>
  );
}
