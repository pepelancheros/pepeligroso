import { useLayoutEffect, useRef } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion.jsx";

gsap.registerPlugin(ScrollTrigger);

// Lenis smooth scroll while mounted, on GSAP's ticker so it and ScrollTrigger share a frame.
// Off under prefers-reduced-motion: the returned ref stays null.
// `options` go to the Lenis constructor and are read only when it's created.
export function useSmoothScroll(options) {
  const lenisRef = useRef(null);
  const optionsRef = useRef(options);
  const reduceMotion = usePrefersReducedMotion();

  // Layout effect: on leaving, Lenis must be gone before useScrollToTop runs,
  // or a scroll in progress would carry on in the next page.
  useLayoutEffect(() => {
    if (reduceMotion) return;

    const lenis = new Lenis(optionsRef.current);
    lenisRef.current = lenis;

    // Every time Lenis moves the page, ScrollTrigger re-reads the position.
    lenis.on("scroll", ScrollTrigger.update);

    // GSAP's ticker passes seconds; Lenis expects milliseconds.
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    // Lenis needs real elapsed time, or scroll stutters after a dropped frame.
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33); // GSAP's default
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reduceMotion]);

  return lenisRef;
}
