import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import worldMapUrl from "../../../assets/images/around-the-world/earth.webp";
import {
  latLonToVector3,
  slerpUnitVectors,
  vector3ToLatLon,
} from "../../../utilities/geo.js";

// Same palette as the globe (src/assets/tailwind.css).
const ROUTE_COLOR = "#efe5df"; // beige-500
const FLOWN_COLOR = "#a41623"; // red-500
// The stage behind the map: beige, or the space background in space mode
// (data-space on the stage).
const STAGE_STOP_CLASSES =
  "[stop-color:var(--color-beige-500)] space:[stop-color:var(--color-space-bg)]";

// Points per leg. Great circles are curves on a flat map, so a leg needs
// several segments to look like the arc the globe draws.
const LEG_SAMPLES = 48;
// Space around the route, in degrees, so no stop touches the edge.
const PADDING = 6;
// Where the route should land, as fractions of the map's box: between the
// panel (left) and the photos (right) on desktop; on phones, the full width
// and the band between the panel (top) and the photos (bottom).
const SAFE_AREA = {
  desktop: { left: 0.3, right: 0.7, top: 0.15, bottom: 0.85 },
  phone: { left: 0.04, right: 0.96, top: 0.3, bottom: 0.62 },
};
const MARKER_RADIUS = 6; // px
// The texture only has land and sea between these latitudes (y = -lat);
// past them it's a solid ice band (render.py in scripts/earth-texture/).
// The view stays inside them when it can, and they fade into the stage over
// EDGE_FADE degrees.
const MAP_TOP = -77; // 77°N
const MAP_BOTTOM = 60; // 60°S
const EDGE_FADE = 10;

// Equirectangular projection: x is the longitude and y the latitude
// (negated, SVG's y points down). The texture is the same 2:1 map the globe
// wraps, so it lines up with no math beyond this.
const project = ({ lat, lon }) => [lon, -lat];

// One leg as SVG path data. If the great circle crosses the antimeridian
// (lon jumps from 180 to -180), the line is cut there instead of crossing
// the whole map.
function getLegPath(from, to) {
  const a = latLonToVector3(from.lat, from.lon);
  const b = latLonToVector3(to.lat, to.lon);
  const point = a.clone();
  let d = "";
  let previousLon = null;

  for (let i = 0; i <= LEG_SAMPLES; i++) {
    slerpUnitVectors(a, b, i / LEG_SAMPLES, point);
    const latLon = vector3ToLatLon(point);
    const [x, y] = project(latLon);
    const jumps =
      previousLon !== null && Math.abs(latLon.lon - previousLon) > 180;
    d += `${i === 0 || jumps ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    previousLon = latLon.lon;
  }
  return d;
}

function getRoutePath(stops) {
  return stops
    .slice(1)
    .map((stop, i) => getLegPath(stops[i], stop))
    .join("");
}

function getRouteBox(stops) {
  const xs = stops.map((stop) => stop.lon);
  const ys = stops.map((stop) => -stop.lat);
  const minX = Math.min(...xs) - PADDING;
  const minY = Math.min(...ys) - PADDING;
  return {
    minX,
    minY,
    width: Math.max(...xs) + PADDING - minX,
    height: Math.max(...ys) + PADDING - minY,
  };
}

const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

// Start of a view of `size` degrees, moved as little as possible to stay
// inside [min, max]. A view bigger than that range is left where it is: the
// map's faded edges then sit inside it.
function keepOnMap(start, size, min, max) {
  return size >= max - min ? start : clamp(start, min, max - size);
}

/**
 * The viewBox (in degrees) for a box of width × height px: the route fits
 * inside the safe area, zoomed out no further than the map's width. Returns
 * the px per degree too, to size things in screen pixels.
 */
function getView(route, width, height) {
  const safe = width >= 768 ? SAFE_AREA.desktop : SAFE_AREA.phone;
  const safeWidth = (safe.right - safe.left) * width;
  const safeHeight = (safe.bottom - safe.top) * height;
  const scale = Math.max(
    Math.min(safeWidth / route.width, safeHeight / route.height),
    width / 360
  );

  // Route center onto the safe area's center, then keep the view on the map.
  const viewWidth = width / scale;
  const viewHeight = height / scale;
  const centerX = route.minX + route.width / 2;
  const centerY = route.minY + route.height / 2;
  const minX = keepOnMap(
    centerX - (((safe.left + safe.right) / 2) * width) / scale,
    viewWidth,
    -180,
    180
  );
  const minY = keepOnMap(
    centerY - (((safe.top + safe.bottom) / 2) * height) / scale,
    viewHeight,
    MAP_TOP,
    MAP_BOTTOM
  );
  return { viewBox: `${minX} ${minY} ${viewWidth} ${viewHeight}`, scale };
}

// The element's size in px, kept up to date.
function useSize(ref) {
  const [size, setSize] = useState(null);
  useLayoutEffect(() => {
    const element = ref.current;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/**
 * The route on a flat map, for browsers without WebGL (or when the globe
 * fails to start). Same stops and colors as the globe, nothing animated:
 * the panels and photos still come in with the scroll on top of it.
 */
export function StaticRouteMap({ stops, upcomingStops, currentIndex }) {
  const svgRef = useRef(null);
  const size = useSize(svgRef);
  // useId gives ":r1:"; colons don't survive inside url(#...).
  const fadeId = `map-fade-${useId().replace(/:/g, "")}`;

  const { flownPath, upcomingPath, routeBox, label } = useMemo(() => {
    const lastFlown = stops[stops.length - 1];
    const names = stops.map((stop) => stop.city).join(", ");
    const next = upcomingStops.map((stop) => stop.city).join(", ");

    return {
      flownPath: getRoutePath(stops),
      upcomingPath:
        upcomingStops.length > 0
          ? getRoutePath([lastFlown, ...upcomingStops])
          : null,
      routeBox: getRouteBox([...stops, ...upcomingStops]),
      label: `Map of the route: ${names}.${next ? ` Next: ${next}.` : ""}`,
    };
  }, [stops, upcomingStops]);

  // Until the first measurement, an empty svg of the right size.
  const view = size && getView(routeBox, size.width, size.height);
  const markerRadius = view ? MARKER_RADIUS / view.scale : 0;

  return (
    <svg
      ref={svgRef}
      className="absolute inset-0 block size-full"
      viewBox={view?.viewBox}
      // getView already matched the viewBox to the box's shape.
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
    >
      {view && (
        <>
          <image
            href={worldMapUrl}
            x={-180}
            y={-90}
            width={360}
            height={180}
            preserveAspectRatio="none"
            // Faded into the stage so the dark text on top stays readable
            // over the sea and the green land.
            opacity={0.8}
          />
          {/* Past MAP_TOP and MAP_BOTTOM the texture is an ice band: it's
              covered with the stage color, which fades out over the map so
              there's no hard edge. The gradients are in map degrees
              (userSpaceOnUse) and "pad" keeps the color solid beyond y1. */}
          <defs>
            <linearGradient
              id={`${fadeId}-top`}
              gradientUnits="userSpaceOnUse"
              x1={0}
              y1={MAP_TOP}
              x2={0}
              y2={MAP_TOP + EDGE_FADE}
            >
              <stop offset="0" className={STAGE_STOP_CLASSES} />
              <stop
                offset="1"
                className={STAGE_STOP_CLASSES}
                stopOpacity="0"
              />
            </linearGradient>
            <linearGradient
              id={`${fadeId}-bottom`}
              gradientUnits="userSpaceOnUse"
              x1={0}
              y1={MAP_BOTTOM}
              x2={0}
              y2={MAP_BOTTOM - EDGE_FADE}
            >
              <stop offset="0" className={STAGE_STOP_CLASSES} />
              <stop
                offset="1"
                className={STAGE_STOP_CLASSES}
                stopOpacity="0"
              />
            </linearGradient>
          </defs>
          {/* 1° past the image on each side hides its antialiased edge. */}
          <rect
            x={-181}
            y={-91}
            width={362}
            height={MAP_TOP + EDGE_FADE + 91}
            fill={`url(#${fadeId}-top)`}
          />
          <rect
            x={-181}
            y={MAP_BOTTOM - EDGE_FADE}
            width={362}
            height={91 - MAP_BOTTOM + EDGE_FADE}
            fill={`url(#${fadeId}-bottom)`}
          />

          <g fill="none" strokeLinecap="round">
            {upcomingPath && (
              <path
                d={upcomingPath}
                stroke={ROUTE_COLOR}
                strokeWidth={2}
                strokeDasharray="2 6"
                vectorEffect="non-scaling-stroke"
                opacity={0.8}
              />
            )}
            {/* Beige under the red so the route reads on ocean and land alike. */}
            <path
              d={flownPath}
              stroke={ROUTE_COLOR}
              strokeWidth={5}
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={flownPath}
              stroke={FLOWN_COLOR}
              strokeWidth={2.5}
              vectorEffect="non-scaling-stroke"
            />
          </g>

          {upcomingStops.map((stop) => {
            const [x, y] = project(stop);
            return (
              <circle
                key={stop.city}
                cx={x}
                cy={y}
                r={markerRadius * 0.8}
                fill="none"
                stroke={ROUTE_COLOR}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
          {stops.map((stop, i) => {
            const [x, y] = project(stop);
            const isCurrent = i === currentIndex;
            return (
              <g key={stop.city}>
                <circle
                  cx={x}
                  cy={y}
                  r={markerRadius * (isCurrent ? 1.4 : 1)}
                  fill={ROUTE_COLOR}
                />
                <circle
                  cx={x}
                  cy={y}
                  r={markerRadius * (isCurrent ? 0.8 : 0.5)}
                  fill={FLOWN_COLOR}
                />
              </g>
            );
          })}
        </>
      )}
    </svg>
  );
}
