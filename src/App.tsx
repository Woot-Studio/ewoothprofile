import { useCallback, useEffect, useState } from "react";
import { notifyIntroDone, requestRefresh } from "./scheduleScene";
import { prefersReducedMotion, shot, skipIntro } from "./shots";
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

  useEffect(() => {
    if (introDone) {
      notifyIntroDone();
    }
  }, [introDone]);

  useEffect(() => {
    let disposed = false;
    const onReady = () => {
      if (disposed) return;
      requestRefresh();
    };

    if (shot) {
      requestRefresh();
    }
    document.fonts?.ready.then(onReady);
    window.addEventListener("load", onReady, { once: true });

    return () => {
      disposed = true;
      window.removeEventListener("load", onReady);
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
