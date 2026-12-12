import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { worldTrip } from "../../data/worldTrip.js";
import { useSmoothScroll } from "../../utilities/useSmoothScroll.jsx";
import {
  INTRO_LENGTH,
  SCROLL_SVH_PER_UNIT,
  STOP_LENGTH,
  getPhase,
  getStopMidpoint,
  getStopStart,
  getTripLength,
} from "./tripTimeline.js";
import { splitTrip } from "./tripStops.js";
import { StopRail } from "./StopRail/StopRail.jsx";
import { Globe } from "./Globe/Globe.jsx";
import { StopPanel } from "./StopPanel/StopPanel.jsx";
import { Polaroids } from "./Polaroids/Polaroids.jsx";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// The scroll covers only the flown stops and ends parked at the last one.
const { flownStops, upcomingStops } = splitTrip(worldTrip);
const currentIndex = flownStops.findIndex((stop) => stop.status === "current");
const lastIndex = flownStops.length - 1;
const tripLength = getTripLength(flownStops.length);

// In trip units: content lands with the plane and leaves on takeoff.
const CONTENT_IN = 0.35;
const CONTENT_OUT = 0.3;
const PHOTO_STAGGER = 0.08;

// Photos load for the stop in view (or being flown to) and this many after it.
const PHOTO_PRELOAD_STOPS = 1;

// During a flight, the stop about to be on screen is the destination.
function getNearStop(phase) {
  return phase.kind === "flight" ? phase.stopIndex + 1 : phase.stopIndex;
}

export function AroundTheWorldView() {
  const sectionRef = useRef(null);
  const introRef = useRef(null);
  const fillRef = useRef(null);
  const timelineRef = useRef(null);
  // Mirror of state.t for the globe, which reads it once per frame.
  const tRef = useRef(0);

  // Change only at stop boundaries; setting the same value every frame is a no-op.
  const [reachedCount, setReachedCount] = useState(0);
  const [activeStop, setActiveStop] = useState(-1);
  // One flag per stop: true once its photos may download. Flags never go
  // back to false, so scrolling back up doesn't download anything twice.
  const [photosRequested, setPhotosRequested] = useState(() =>
    flownStops.map(() => false)
  );

  const lenisRef = useSmoothScroll();

  useGSAP(
    () => {
      // Builds the timeline once per motion preference. If the setting
      // changes with the page open, matchMedia reverts everything made in
      // the callback and runs it again with the other condition.
      const mm = gsap.matchMedia();
      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          fullMotion: "(prefers-reduced-motion: no-preference)",
        },
        (context) => buildTimeline(context.conditions.reduceMotion)
      );
      return () => mm.revert();
    },
    { scope: sectionRef }
  );

  // Builds the scroll timeline: GSAP tweens state.t, the single source of
  // truth, and everything else is derived from it.
  function buildTimeline(reduceMotion) {
    const state = { t: 0 };
    let requestedNear = -1;

    const render = () => {
      tRef.current = state.t;
      const phase = getPhase(state.t, flownStops.length);

      gsap.set(fillRef.current, { scaleX: state.t / tripLength });

      setReachedCount(
        flownStops.filter((_, i) => state.t >= getStopStart(i)).length
      );
      setActiveStop(phase.kind === "stop" ? phase.stopIndex : -1);

      const near = getNearStop(phase);
      if (near !== requestedNear) {
        requestedNear = near;
        const last = Math.min(lastIndex, near + PHOTO_PRELOAD_STOPS);
        setPhotosRequested((requested) =>
          requested.map((flag, i) => flag || (i >= near && i <= last))
        );
      }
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
    // Reduced motion keeps every fade (content still comes and goes with
    // the stops) and drops the travel: offsets become 0, the photos skip
    // the throw and sit at their resting tilt.
    const move = (distance) => (reduceMotion ? 0 : distance);

    // Intro title fades out over the first 60% of the intro.
    timeline.to(
      introRef.current,
      {
        autoAlpha: 0,
        y: move(-40),
        duration: INTRO_LENGTH * 0.6,
        ease: "power1.in",
      },
      0
    );

    // Each stop's panel and photos, placed on the same timeline as the
    // plane. Being scrubbed, they play backwards when scrolling up.
    const select = gsap.utils.selector(sectionRef);
    flownStops.forEach((_, i) => {
      const arrive = getStopStart(i);
      const leave = arrive + STOP_LENGTH;
      const panel = select(`[data-stop-panel="${i}"]`);
      const photos = select(`[data-polaroid="${i}"]`);

      // fromTo, not from: the "from" values are applied right away
      // (immediateRender), so every panel starts hidden.
      timeline.fromTo(
        panel,
        { autoAlpha: 0, y: move(32) },
        { autoAlpha: 1, y: 0, duration: CONTENT_IN, ease: "power2.out" },
        arrive - CONTENT_IN
      );
      if (photos.length > 0) {
        // Thrown in from below, spinning a bit more than their resting tilt.
        timeline.fromTo(
          photos,
          {
            autoAlpha: 0,
            y: move(160),
            rotation: (_, el) =>
              Number(el.dataset.rotation) * (reduceMotion ? 1 : 3),
          },
          {
            autoAlpha: 1,
            y: 0,
            rotation: (_, el) => Number(el.dataset.rotation),
            duration: CONTENT_IN,
            stagger: PHOTO_STAGGER,
            ease: reduceMotion ? "none" : "back.out(1.4)",
          },
          arrive - CONTENT_IN + PHOTO_STAGGER
        );
      }

      // The last stop stays: that's where the plane parks.
      if (i === lastIndex) return;
      timeline.to(
        panel,
        {
          autoAlpha: 0,
          y: move(-24),
          duration: CONTENT_OUT,
          ease: "power1.in",
        },
        leave
      );
      if (photos.length > 0) {
        timeline.to(
          photos,
          {
            autoAlpha: 0,
            y: move(-140),
            x: move(60),
            duration: CONTENT_OUT,
            stagger: PHOTO_STAGGER / 2,
            ease: "power1.in",
          },
          leave
        );
      }
    });

    timelineRef.current = timeline;
    render();
  }

  const scrollToStop = (stopIndex) => {
    const scrollTrigger = timelineRef.current?.scrollTrigger;
    if (!scrollTrigger) return;

    // Inverse of what ScrollTrigger does: from t back to a scroll position.
    const progress = getStopMidpoint(stopIndex) / tripLength;
    const y =
      scrollTrigger.start +
      progress * (scrollTrigger.end - scrollTrigger.start);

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
        aria-label="Around the world route"
        className="relative"
        // Scroll distance = section height - one screen (the sticky stage).
        style={{
          height: `calc(${tripLength * SCROLL_SVH_PER_UNIT}svh + 100svh)`,
        }}
      >
        <div className="sticky top-0 h-svh overflow-hidden bg-beige-500 text-black-500">
          <Globe
            tRef={tRef}
            stops={flownStops}
            upcomingStops={upcomingStops}
            currentIndex={currentIndex}
          />

          <div
            ref={introRef}
            // The title sits over the spinning map: a shadow in the stage color
            // keeps it legible over the darker sea and land.
            className="absolute inset-0 flex flex-col items-center justify-center gap-6 px-6 text-center text-shadow-lg text-shadow-beige-500"
          >
            <h1 className="m-0 font-display text-6xl font-normal uppercase md:text-8xl">
              Around the world
            </h1>
            <p className="m-0 font-body text-sm uppercase tracking-widest">
              Scroll to take off
            </p>
          </div>

          {flownStops.map((stop, i) => (
            <Polaroids
              key={stop.city}
              stop={stop}
              stopIndex={i}
              shouldLoad={photosRequested[i]}
            />
          ))}

          {/* One shared grid cell: panels stack, the box fits the tallest. */}
          <div className="pointer-events-none absolute inset-x-4 top-24 grid text-shadow-md text-shadow-beige-500 md:inset-x-auto md:left-[5vw] md:top-1/2 md:w-80 md:-translate-y-1/2">
            {flownStops.map((stop, i) => (
              <StopPanel
                key={stop.city}
                stop={stop}
                stopIndex={i}
                upcomingStops={i === lastIndex ? upcomingStops : null}
              />
            ))}
          </div>

          <StopRail
            stops={flownStops}
            tripLength={tripLength}
            reachedCount={reachedCount}
            activeStop={activeStop}
            fillRef={fillRef}
            onSelectStop={scrollToStop}
          />
        </div>
      </section>
    </main>
  );
}
