import { MathUtils } from "three";

// The desk globe's axis leans like the Earth's. Globe and stand share it.
export const AXIAL_TILT = MathUtils.degToRad(23.4);

// Idle spin while the page sits at the intro, in radians per second.
// Deliberately endless (owner override of R-39); reduced motion stops it.
export const IDLE_SPIN_SPEED = 0.25;

// How far the stand and the books sink while they fade, in globe radii.
export const DESK_DROP = 3.2;

// Intro progress (k) from which the plane and the first stop's panel fade
// in, over the rest of the intro.
export const INTRO_CONTENT_START = 0.78;

// Intro progress by which the title has faded out, before the camera moves.
export const INTRO_TITLE_END = 1 / 2.2;

const clamp01 = (x) => Math.max(0, Math.min(1, x));

const easeInOutQuad = (x) =>
  x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;

// 0 before `start`, 1 after `start + length`, eased in between. Each part
// of the transition runs on its own stretch of the intro, overlapping.
function getWindow(k, start, length) {
  return easeInOutQuad(clamp01((k - start) / length));
}

/**
 * Progress (0..1) of each part of the transition at intro progress k:
 * - drop: the stand and the books sink and fade out,
 * - straighten: the axis loses its tilt,
 * - approach: the camera closes in and the globe turns to the first stop.
 */
export function getDeskTransition(k) {
  return {
    drop: getWindow(k, 0.1, 0.4),
    straighten: getWindow(k, 0.15, 0.5),
    approach: getWindow(k, 0.2, 0.8),
  };
}

// How far into space (0..1) at intro progress k; 1 for the whole trip.
// Past SPACE_MODE_THRESHOLD the page and the navbar switch palette.
export function getSpaceIntensity(k) {
  return clamp01((k - 0.6) / 0.3);
}
export const SPACE_MODE_THRESHOLD = 0.5;

// Camera at t = 0. Landscape: the globe right of the title. Short landscape
// (phones on their side): farther back and lower, clear of the navbar.
// Portrait: centered, the whole desk under the title.
const WIDE_START = { distance: 8.6, x: -1.9, y: -0.75 };
const SHORT_START = { distance: 9.6, x: -3, y: -0.36 };
const TALL_START = { distance: 11.5, x: 0, y: 0 };
const SHORT_STAGE = 500; // px

export function getDeskCamera(aspect, height) {
  if (aspect <= 1) return TALL_START;
  return height < SHORT_STAGE ? SHORT_START : WIDE_START;
}
