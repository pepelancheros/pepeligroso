import { useRef } from "react";
import gsap from "gsap";
import { useSmoothScroll } from "./useSmoothScroll.jsx";

const STAGE_SECONDS = 1.4;
const STAGE_EASE = "power2.inOut";
const stageEasing = gsap.parseEase(STAGE_EASE);

// Ignores float noise around a stage, not real scrolls.
const STAGE_EPSILON = 1e-4;

// A wheel event starts a new gesture after a pause, or when its delta jumps
// above the previous one: trackpad inertia only ever decays, a new swipe ramps up.
const GESTURE_GAP_MS = 150;
const GESTURE_RAMP = 1.3;
const GESTURE_RAMP_MARGIN = 2;
const MIN_GESTURE_DELTA = 2;

// The stage in the scroll direction (1 down, -1 up). With `includeCurrent`,
// progress already sitting on a stage returns that stage.
function getStagePoint(stagePoints, progress, direction, includeCurrent) {
  const offset = includeCurrent ? -STAGE_EPSILON : STAGE_EPSILON;
  if (direction > 0) {
    return stagePoints.find((point) => point > progress + offset);
  }
  return stagePoints.filter((point) => point < progress - offset).pop();
}

// ScrollTrigger `snap` for input Lenis doesn't see (keyboard, scrollbar
// drag) and for reduced motion, where Lenis is off.
export function getStageSnap(stagePoints, reduceMotion) {
  return {
    snapTo: (progress, self) =>
      getStagePoint(stagePoints, progress, self.direction, true),
    delay: 0.1,
    duration: reduceMotion ? 0.01 : STAGE_SECONDS,
    ease: STAGE_EASE,
  };
}

// Smooth scroll where the first wheel/touch movement of a gesture scrolls to
// the next stage (progress 0..1 of the timeline's ScrollTrigger) in that
// direction; the rest of the gesture is swallowed.
export function useAssistedScroll(stagePoints, timelineRef) {
  const gestureRef = useRef({
    scrollingUntil: 0,
    used: false,
    lastTime: 0,
    lastDelta: 0,
  });

  const lenisRef = useSmoothScroll({
    // Called before Lenis handles each event; returning false skips Lenis.
    virtualScroll: ({ deltaY, event }) => {
      const scrollTrigger = timelineRef.current?.scrollTrigger;
      const lenis = lenisRef.current;
      if (!scrollTrigger || !lenis || event.ctrlKey) return true;

      const gesture = gestureRef.current;
      // Each finger on the screen is one gesture.
      if (event.type === "touchstart") {
        gesture.used = false;
        return true;
      }
      if (event.cancelable) event.preventDefault();
      if (event.type === "touchend") return false;

      const now = performance.now();
      const delta = Math.abs(deltaY);
      if (
        event.type === "wheel" &&
        (now - gesture.lastTime > GESTURE_GAP_MS ||
          delta > gesture.lastDelta * GESTURE_RAMP + GESTURE_RAMP_MARGIN)
      ) {
        gesture.used = false;
      }
      gesture.lastTime = now;
      gesture.lastDelta = delta;

      // Not Lenis's onComplete: it never fires if the scroll is interrupted.
      if (now < gesture.scrollingUntil || gesture.used) return false;
      if (delta < MIN_GESTURE_DELTA) return false;

      const target = getStagePoint(
        stagePoints,
        scrollTrigger.progress,
        Math.sign(deltaY)
      );
      if (target === undefined) return false;

      gesture.used = true;
      gesture.scrollingUntil = now + STAGE_SECONDS * 1000;
      lenis.scrollTo(
        scrollTrigger.start +
          target * (scrollTrigger.end - scrollTrigger.start),
        { duration: STAGE_SECONDS, easing: stageEasing }
      );
      return false;
    },
  });
}
