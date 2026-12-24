import { latLonToVector3, slerpUnitVectors } from "../../utilities/geo.js";
import { getPhase } from "./tripTimeline.js";

// Peak height of a leg's arc, in globe radii: a short hop stays low, a
// long-haul climbs. EXTRA is what a half-world (π radians) leg adds.
const ARC_BASE_HEIGHT = 0.04;
const ARC_EXTRA_HEIGHT = 0.1;

// Keeps route dots just above the surface so the globe doesn't hide them.
const SURFACE_LIFT = 0.004;

// Route dots per radian of leg, with a floor so short hops still look solid.
const POINTS_PER_RADIAN = 150;
const MIN_POINTS_PER_LEG = 30;

export const easeInOut = (p) => 0.5 - 0.5 * Math.cos(Math.PI * p);

// Height above the surface at fraction s of a leg: 0 at both ends, peak in
// the middle (sin(πs) goes 0 → 1 → 0).
export function getArcAltitude(leg, s) {
  return leg.height * Math.sin(Math.PI * s);
}

// Point on a leg's arc: slerp gives the spot on the surface (unit vector),
// scaling it pushes it outward by the altitude.
export function getArcPoint(leg, s, target) {
  slerpUnitVectors(leg.from, leg.to, s, target);
  return target.multiplyScalar(1 + SURFACE_LIFT + getArcAltitude(leg, s));
}

/**
 * Precomputes the route once: the legs between stops and every dot along
 * them, packed in a Float32Array (x, y, z, x, y, z...) ready for a
 * BufferGeometry. A single stop gives no legs and no dots. Lower density =
 * dotted route.
 */
export function createFlightPath(
  stops,
  {
    pointsPerRadian = POINTS_PER_RADIAN,
    minPointsPerLeg = MIN_POINTS_PER_LEG,
  } = {}
) {
  const stopVectors = stops.map((stop) => latLonToVector3(stop.lat, stop.lon));
  const legs = [];
  const coordinates = [];
  let pointCount = 0;

  for (let i = 0; i < stopVectors.length - 1; i++) {
    const from = stopVectors[i];
    const to = stopVectors[i + 1];
    const angle = from.angleTo(to); // radians of great circle between them
    const leg = {
      from,
      to,
      angle,
      height: ARC_BASE_HEIGHT + (ARC_EXTRA_HEIGHT * angle) / Math.PI,
      steps: Math.max(minPointsPerLeg, Math.round(angle * pointsPerRadian)),
      // Index of this leg's first dot. Legs share their end dot with the next
      // leg's start, so only the first leg adds its j = 0.
      startIndex: i === 0 ? 0 : pointCount - 1,
    };

    const point = from.clone();
    for (let j = i === 0 ? 0 : 1; j <= leg.steps; j++) {
      getArcPoint(leg, j / leg.steps, point);
      coordinates.push(point.x, point.y, point.z);
      pointCount++;
    }
    legs.push(leg);
  }

  return { stopVectors, legs, positions: new Float32Array(coordinates) };
}

/**
 * Where the plane is at t: the leg it's on and how far into it (s, 0–1).
 * At a stop it waits at the start of the next leg; at the last stop, at the
 * end of the previous one. The flight is eased so it speeds up and slows down.
 * With one stop, legs holds just the upcoming leg the parked plane faces.
 */
export function getRoutePosition(t, legs, stopCount) {
  const phase = getPhase(t, stopCount);
  const { kind, stopIndex, progress } = phase;

  if (kind === "flight") {
    return { phase, leg: legs[stopIndex], s: easeInOut(progress) };
  }
  if (stopIndex < legs.length) {
    return { phase, leg: legs[stopIndex], s: 0 };
  }
  return { phase, leg: legs[legs.length - 1], s: 1 };
}

// How many dots of the route are already flown at (leg, s).
export function getFlownPointCount(leg, s) {
  return leg.startIndex + Math.floor(s * leg.steps) + 1;
}

// Stretch of route shown ahead of the plane, in radians of arc. It fades
// from the plane's nose to nothing at this distance.
// Set it to 0 to hide the route ahead entirely: only the red trail behind
// the plane shows, and each stop's marker appears when the plane lands there.
const LOOKAHEAD_ANGLE = 0.35;
// Share of a flight over which that stretch fades in after takeoff, so
// nothing ahead is visible while the plane still sits at the stop.
const LOOKAHEAD_FADE_IN = 0.12;

const clamp01 = (x) => Math.max(0, Math.min(1, x));

/**
 * The route isn't announced up front: only while flying, a short stretch
 * ahead of the plane shows, fading out with distance like headlights.
 * Writes one alpha per route dot (0 = hidden) into `alphas`, and returns how
 * many stop markers are visible: those reached, plus the destination once
 * the stretch touches it.
 */
export function writeLookahead({ phase, leg, s }, alphas) {
  alphas.fill(0);
  const reached = phase.stopIndex + 1;
  if (phase.kind !== "flight" || LOOKAHEAD_ANGLE <= 0) return reached;

  const planeIndex = getFlownPointCount(leg, s) - 1;
  const destinationIndex = leg.startIndex + leg.steps;
  // Converted to dots of this leg: short legs pack their dots tighter.
  const length = (LOOKAHEAD_ANGLE / leg.angle) * leg.steps;
  const strength = easeInOut(clamp01(phase.progress / LOOKAHEAD_FADE_IN));

  const last = Math.min(destinationIndex, Math.floor(planeIndex + length));
  for (let i = planeIndex; i <= last; i++) {
    alphas[i] = strength * (1 - (i - planeIndex) / length);
  }

  return destinationIndex <= last ? reached + 1 : reached;
}
