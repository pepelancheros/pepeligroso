import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { worldTrip } from "../../data/worldTrip.js";
import { useSmoothScroll } from "../../utilities/useSmoothScroll.jsx";
import {
  INTRO_LENGTH,
  SCROLL_SVH_PER_UNIT,
  getPhase,
  getStopMidpoint,
  getStopStart,
  getTripLength,
} from "./tripTimeline.js";
import { StopRail } from "./StopRail/StopRail.jsx";
import { Globe } from "./Globe/Globe.jsx";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const tripLength = getTripLength(worldTrip.length);

const PHASE_LABELS = { intro: "intro", stop: "parada", flight: "vuelo" };

export function AroundTheWorldView() {
  const sectionRef = useRef(null);
  const introRef = useRef(null);
  const fillRef = useRef(null);
  const timelineRef = useRef(null);
  // Mirror of state.t for the globe, which reads it once per frame.
  const tRef = useRef(0);
  // Debug readout, written straight to the DOM on every frame.
  const debugPhaseRef = useRef(null);
  const debugProgressRef = useRef(null);
  const debugStopRef = useRef(null);
  const debugTRef = useRef(null);

  // Changes only at stop boundaries; setting the same number every frame is a no-op.
  const [reachedCount, setReachedCount] = useState(0);
  const [currentStop, setCurrentStop] = useState(-1);

  const lenisRef = useSmoothScroll();

  useGSAP(
    () => {
      // The single source of truth: GSAP tweens state.t, everything else is
      // derived from it.
      const state = { t: 0 };

      const render = () => {
        tRef.current = state.t;
        const phase = getPhase(state.t, worldTrip.length);
        const stop = worldTrip[phase.stopIndex];

        debugPhaseRef.current.textContent = PHASE_LABELS[phase.kind];
        debugProgressRef.current.textContent = phase.progress.toFixed(2);
        debugStopRef.current.textContent =
          phase.kind === "flight"
            ? `${stop.name} → ${worldTrip[phase.stopIndex + 1].name}`
            : stop.name;
        debugTRef.current.textContent = `${state.t.toFixed(2)} / ${tripLength}`;

        gsap.set(fillRef.current, { scaleX: state.t / tripLength });

        setReachedCount(
          worldTrip.filter((_, i) => state.t >= getStopStart(i)).length
        );
        setCurrentStop(phase.kind === "stop" ? phase.stopIndex : -1);
      };

      // Timeline time is measured in trip units: duration tripLength, and
      // positions (the last argument of .to) are values of t.
      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: "bottom bottom",
          // true = the playhead follows the scroll directly. Lenis already
          // smooths the scroll; a numeric scrub would add a second lag.
          scrub: true,
        },
      });

      timeline.to(
        state,
        { t: tripLength, duration: tripLength, onUpdate: render },
        0
      );
      // Intro title fades out over the first 60% of the intro.
      timeline.to(
        introRef.current,
        { autoAlpha: 0, y: -40, duration: INTRO_LENGTH * 0.6, ease: "power1.in" },
        0
      );

      timelineRef.current = timeline;
      render();
    },
    { scope: sectionRef }
  );

  const scrollToStop = (stopIndex) => {
    const scrollTrigger = timelineRef.current?.scrollTrigger;
    if (!scrollTrigger) return;

    // Inverse of what ScrollTrigger does: from t back to a scroll position.
    const progress = getStopMidpoint(stopIndex) / tripLength;
    const y =
      scrollTrigger.start + progress * (scrollTrigger.end - scrollTrigger.start);

    if (lenisRef.current) {
      lenisRef.current.scrollTo(y, { duration: 1.6 });
    } else {
      window.scrollTo({ top: y });
    }
  };

  return (
    <main>
      <section
        ref={sectionRef}
        aria-label="Recorrido de la vuelta al mundo"
        className="relative"
        // Scroll distance = section height - one screen (the sticky stage).
        style={{
          height: `calc(${tripLength * SCROLL_SVH_PER_UNIT}svh + 100svh)`,
        }}
      >
        <div className="sticky top-0 h-svh overflow-hidden bg-blue-500 text-beige-500">
          <Globe tRef={tRef} stops={worldTrip} />

          <div
            ref={introRef}
            // The title sits over the spinning map: a shadow in the stage color
            // keeps it legible over the light blue and green.
            className="absolute inset-0 flex flex-col items-center justify-center gap-6 px-6 text-center text-shadow-lg text-shadow-blue-500"
          >
            <h1 className="m-0 font-display text-6xl font-normal uppercase md:text-8xl">
              La vuelta al mundo
            </h1>
            <p className="m-0 font-body text-sm uppercase tracking-widest">
              Desliza para despegar
            </p>
          </div>

          {/* Temporary: shows that the scroll → t → phase logic works. */}
          <dl className="absolute left-4 top-24 m-0 grid grid-cols-[auto_auto] gap-x-4 gap-y-1 rounded bg-black/40 px-4 py-3 font-mono text-sm">
            <dt className="opacity-60">fase</dt>
            <dd ref={debugPhaseRef} className="m-0" />
            <dt className="opacity-60">progreso</dt>
            <dd ref={debugProgressRef} className="m-0 tabular-nums" />
            <dt className="opacity-60">parada</dt>
            <dd ref={debugStopRef} className="m-0" />
            <dt className="opacity-60">t</dt>
            <dd ref={debugTRef} className="m-0 tabular-nums" />
          </dl>

          <StopRail
            stops={worldTrip}
            tripLength={tripLength}
            reachedCount={reachedCount}
            currentStop={currentStop}
            fillRef={fillRef}
            onSelectStop={scrollToStop}
          />
        </div>
      </section>
    </main>
  );
}
