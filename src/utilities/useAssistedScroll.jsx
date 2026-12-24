import { useRef } from "react";
import gsap from "gsap";
import { useSmoothScroll } from "./useSmoothScroll.jsx";

const STAGE_EASE = "sine.inOut";
const stageEasing = gsap.parseEase(STAGE_EASE);

// One pixel of scroll, as progress. Browsers round the scroll position, so a
// page resting on a stage can sit a fraction of a pixel off it.
const getTolerance = ({ start, end }) => 1 / (end - start);

// A wheel event starts a new gesture after a pause, or when its delta jumps
// above the previous one: trackpad inertia only ever decays, a new swipe ramps up.
const GESTURE_GAP_MS = 150;
const GESTURE_RAMP = 1.3;
const GESTURE_RAMP_MARGIN = 2;
const MIN_GESTURE_DELTA = 2;

// Index of the stage in the scroll direction (1 down, -1 up), or -1. With
// `includeCurrent`, progress already sitting on a stage returns that stage.
function getStageIndex(
  stagePoints,
  progress,
  direction,
  tolerance,
  includeCurrent
) {
  const offset = includeCurrent ? -tolerance : tolerance;
  if (direction > 0) {
    return stagePoints.findIndex((point) => point > progress + offset);
  }
  for (let i = stagePoints.length - 1; i >= 0; i--) {
    if (stagePoints[i] < progress - offset) return i;
  }
  return -1;
}

// ScrollTrigger `snap` for input Lenis doesn't see (keyboard, scrollbar
// drag) and for reduced motion, where Lenis is off.
export function getStageSnap(stagePoints, stageDurations, reduceMotion) {
  return {
    snapTo: (progress, self) =>
      stagePoints[
        getStageIndex(
          stagePoints,
          progress,
          self.direction,
          getTolerance(self),
          true
        )
      ],
    delay: 0.1,
    // GSAP scales a { min, max } duration by the distance snapped.
    duration: reduceMotion
      ? 0.01
      : { min: Math.min(...stageDurations), max: Math.max(...stageDurations) },
    ease: STAGE_EASE,
  };
}

// Each wheel/touch gesture scrolls to the next stage (ScrollTrigger progress
// 0..1) in its direction; `stageDurations[i]` is seconds from stage i to i + 1.
export function useAssistedScroll(stagePoints, timelineRef, stageDurations) {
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

      const direction = Math.sign(deltaY);
      const target = getStageIndex(
        stagePoints,
        scrollTrigger.progress,
        direction,
        getTolerance(scrollTrigger)
      );
      if (target === -1) return false;

      const duration = stageDurations[direction > 0 ? target - 1 : target];
      gesture.used = true;
      gesture.scrollingUntil = now + duration * 1000;
      lenis.scrollTo(
        scrollTrigger.start +
          stagePoints[target] * (scrollTrigger.end - scrollTrigger.start),
        { duration, easing: stageEasing }
      );
      return false;
    },
  });
}
