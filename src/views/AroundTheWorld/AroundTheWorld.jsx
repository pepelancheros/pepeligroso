import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { worldTrip } from "../../data/worldTrip.js";
import { worldTripTest } from "../../data/worldTripTest.js";
import {
  getStageSnap,
  useAssistedScroll,
} from "../../utilities/useAssistedScroll.jsx";
import {
  INTRO_LENGTH,
  SCROLL_SVH_PER_UNIT,
  STOP_LENGTH,
  getPhase,
  getStopRest,
  getStopStart,
  getTripLength,
} from "./tripTimeline.js";
import { splitTrip } from "./tripStops.js";
import {
  INTRO_CONTENT_START,
  INTRO_TITLE_END,
  SPACE_MODE_THRESHOLD,
  getSpaceIntensity,
} from "./DeskStand/deskIntro.js";
import { useSpaceMode } from "../../utilities/useSpaceMode.jsx";
import { createFlightPath } from "./flightPath.js";
import { Globe } from "./Globe/Globe.jsx";
import { StopPanel } from "./StopPanel/StopPanel.jsx";
import { MAX_POLAROIDS, Polaroids } from "./Polaroids/Polaroids.jsx";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// Replaced at build time (tripData.js in the repo root), so the unused list
// is dropped from the bundle.
const trip = process.env.TRIP_DATA === "test" ? worldTripTest : worldTrip;

// The scroll covers only the flown stops and ends parked at the last one.
const { flownStops, upcomingStops } = splitTrip(trip);
const currentIndex = flownStops.findIndex((stop) => stop.status === "current");
const lastIndex = flownStops.length - 1;
const tripLength = getTripLength(flownStops.length);

// Scroll progress (0..1) where the page can rest: the intro and every stop.
const stagePoints = [
  0,
  ...flownStops.map((_, i) =>
    i === lastIndex ? 1 : getStopRest(i) / tripLength
  ),
];

// Seconds from each stage to the next (intro to the first stop, then each
// leg), growing with great-circle distance so ocean crossings don't rush.
const INTRO_STAGE_SECONDS = 2.4; // longer: the desk transition
const BASE_STAGE_SECONDS = 1.5;
const SECONDS_PER_RADIAN = 1.3;
const MAX_STAGE_SECONDS = 3.2;
const stageDurations = [
  INTRO_STAGE_SECONDS,
  ...createFlightPath(flownStops).legs.map(({ angle }) =>
    Math.min(
      MAX_STAGE_SECONDS,
      BASE_STAGE_SECONDS + angle * SECONDS_PER_RADIAN
    )
  ),
];

// In trip units: content lands with the plane and leaves on takeoff.
const CONTENT_IN = 0.35;
const CONTENT_OUT = 0.3;
const PHOTO_STAGGER = 0.08;

// The last polaroid lands MAX_POLAROIDS staggers after arrival.
if (
  process.env.NODE_ENV !== "production" &&
  MAX_POLAROIDS * PHOTO_STAGGER > getStopRest(0) - getStopStart(0)
) {
  console.warn(
    "AroundTheWorld: polaroids land after the page rests at a stop. Raise STOP_LENGTH in tripTimeline.js."
  );
}

// Photos load for the stop in view (or being flown to) and this many after it.
const PHOTO_PRELOAD_STOPS = 1;

// During a flight, the stop about to be on screen is the destination.
function getNearStop(phase) {
  return phase.kind === "flight" ? phase.stopIndex + 1 : phase.stopIndex;
}

export function AroundTheWorldView() {
  const sectionRef = useRef(null);
  const introRef = useRef(null);
  const timelineRef = useRef(null);
  // Mirror of state.t for the globe, which reads it once per frame.
  const tRef = useRef(0);

  // One flag per stop: true once its photos may download. Flags never go
  // back to false, so scrolling back up doesn't download anything twice.
  const [photosRequested, setPhotosRequested] = useState(() =>
    flownStops.map(() => false)
  );

  // Lives in App.jsx so the navbar follows it too; resets when leaving.
  const [spaceMode, setSpaceMode] = useSpaceMode();

  useAssistedScroll(stagePoints, timelineRef, stageDurations);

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
    let inSpace = null;

    const render = () => {
      tRef.current = state.t;
      const phase = getPhase(state.t, flownStops.length);

      // render runs on every scroll frame: only touch React state when the
      // mode actually flips.
      const k = phase.kind === "intro" ? phase.progress : 1;
      const space = getSpaceIntensity(k) > SPACE_MODE_THRESHOLD;
      if (space !== inSpace) {
        inSpace = space;
        setSpaceMode(space);
      }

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
        snap: getStageSnap(stagePoints, stageDurations, reduceMotion),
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

    // Intro title: fades out early while it rises 40px over the whole intro.
    timeline.to(
      introRef.current,
      { autoAlpha: 0, duration: INTRO_LENGTH * INTRO_TITLE_END },
      0
    );
    timeline.to(introRef.current, { y: move(-40), duration: INTRO_LENGTH }, 0);

    // Each stop's panel and photos, placed on the same timeline as the
    // plane. Being scrubbed, they play backwards when scrolling up.
    const select = gsap.utils.selector(sectionRef);
    flownStops.forEach((_, i) => {
      const arrive = getStopStart(i);
      const leave = arrive + STOP_LENGTH;
      const panel = select(`[data-stop-panel="${i}"]`);
      const photos = select(`[data-polaroid="${i}"]`);

      // The first panel comes in with the plane, at the end of the intro.
      const panelIn =
        i === 0
          ? INTRO_LENGTH * INTRO_CONTENT_START
          : arrive - CONTENT_IN;
      // fromTo, not from: the "from" values are applied right away
      // (immediateRender), so every panel starts hidden.
      timeline.fromTo(
        panel,
        { autoAlpha: 0, y: move(32) },
        { autoAlpha: 1, y: 0, duration: arrive - panelIn, ease: "power2.out" },
        panelIn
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
        {/* data-space turns on the space: variants for everything inside. */}
        <div
          data-space={spaceMode ? "" : undefined}
          className="space-transition sticky top-0 h-svh overflow-hidden bg-beige-500 text-black-500 space:bg-space-bg space:text-space-ink"
        >
          <Globe
            tRef={tRef}
            stops={flownStops}
            upcomingStops={upcomingStops}
            currentIndex={currentIndex}
          />

          {/* Top left: the desk globe sits to its right on wide screens
              and below it on tall ones (camera start in deskIntro.js). */}
          <div
            ref={introRef}
            className="pointer-events-none absolute left-[max(5vw,16px)] top-[calc(4rem+clamp(16px,6vh,70px))] flex max-w-[min(36rem,90vw)] flex-col gap-6"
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

          {/* One shared grid cell: panels stack, the box fits the tallest.
              Short stages (phones on their side) center it below the navbar. */}
          <div className="pointer-events-none absolute inset-x-4 top-24 grid text-shadow-md text-shadow-beige-500 space-transition space:text-shadow-space-bg md:inset-x-auto md:left-[5vw] md:top-1/2 md:w-80 md:-translate-y-1/2 md:[@media(height<500px)]:mt-10">
            {flownStops.map((stop, i) => (
              <StopPanel
                key={stop.city}
                stop={stop}
                stopIndex={i}
                upcomingStops={i === lastIndex ? upcomingStops : null}
              />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
