// The tour is measured in trip units (t), split into intro, stop, flight, ..., stop.
// A stop lasts just long enough for its polaroids to land (checked in AroundTheWorld.jsx).
// The intro is long: it carries the desk-globe transition (DeskStand/deskIntro.js).
export const INTRO_LENGTH = 2;
export const STOP_LENGTH = 0.4;
export const FLIGHT_LENGTH = 1.4;

// Page scroll per trip unit.
export const SCROLL_SVH_PER_UNIT = 80;

const clamp01 = (x) => Math.max(0, Math.min(1, x));

export function getTripLength(stopCount) {
  return (
    INTRO_LENGTH + stopCount * STOP_LENGTH + (stopCount - 1) * FLIGHT_LENGTH
  );
}

export function getStopStart(stopIndex) {
  return INTRO_LENGTH + stopIndex * (STOP_LENGTH + FLIGHT_LENGTH);
}

// At takeoff itself the plane already turns toward the next leg.
const TAKEOFF_MARGIN = 0.03;

// Where the page rests at a stop: content in place, plane about to take off.
export function getStopRest(stopIndex) {
  return getStopStart(stopIndex) + STOP_LENGTH - TAKEOFF_MARGIN;
}

/**
 * During a flight, stopIndex is the stop the plane is leaving.
 * @returns {{ kind: "intro" | "stop" | "flight", stopIndex: number, progress: number }}
 */
export function getPhase(t, stopCount) {
  if (t < INTRO_LENGTH) {
    return { kind: "intro", stopIndex: 0, progress: clamp01(t / INTRO_LENGTH) };
  }

  let rest = t - INTRO_LENGTH;
  for (let i = 0; i < stopCount; i++) {
    // The last stop absorbs whatever is left, so t === tripLength is still
    // "stop, progress 1" and never falls off the end.
    if (rest < STOP_LENGTH || i === stopCount - 1) {
      return { kind: "stop", stopIndex: i, progress: clamp01(rest / STOP_LENGTH) };
    }
    rest -= STOP_LENGTH;

    if (rest < FLIGHT_LENGTH) {
      return { kind: "flight", stopIndex: i, progress: rest / FLIGHT_LENGTH };
    }
    rest -= FLIGHT_LENGTH;
  }
}
