import planeUrl from "../../../assets/images/around-the-world/plane-empty.webp";
import headsUrl from "../../../assets/images/around-the-world/plane-heads.webp";

// 1024×1024, nose up (rotation 0 = up), stacked exactly.
const IMAGE_LAYERS = [planeUrl, headsUrl];
const LAYER_CLASSES = "absolute inset-0 size-full";

// Blades behind the nose cone, centered on the spinner (512, 51). transform-fill
// makes origin-center the blades' own center, not the SVG's.
function Propeller() {
  return (
    <svg viewBox="0 0 1024 1024" className={LAYER_CLASSES} aria-hidden="true">
      <g
        className="origin-center fill-black-500 stroke-black-900 transform-fill motion-safe:group-data-flying:animate-propeller"
        strokeWidth="9"
      >
        <ellipse cx="444" cy="51" rx="72" ry="15" />
        <ellipse cx="580" cy="51" rx="72" ry="15" />
      </g>
    </svg>
  );
}

/**
 * HTML layer over the canvas: the plane never moves, the globe turns under
 * it. Tailwind centers both elements (left/top 50% + the `translate`
 * property); the globe's frame loop writes `transform` (heading, size, bank)
 * and `opacity`, plus `data-flying`, which spins the propeller between stops.
 * Never put a transform utility (rotate-*, scale-*) on the container: the loop
 * overwrites it. The layers inside (propeller, plane, heads) turn as one.
 */
export function Plane({ planeRef, shadowRef }) {
  return (
    <>
      <div
        ref={shadowRef}
        className="pointer-events-none absolute left-1/2 top-1/2 size-20 -translate-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(0_0_0/0.45),transparent)] opacity-0 will-change-transform md:size-26"
      />
      <div
        ref={planeRef}
        className="group pointer-events-none absolute left-1/2 top-1/2 size-30 -translate-1/2 opacity-0 will-change-transform md:size-40"
      >
        <Propeller />
        {IMAGE_LAYERS.map((src) => (
          <img
            key={src}
            src={src}
            alt=""
            width="1024"
            height="1024"
            className={LAYER_CLASSES}
          />
        ))}
      </div>
    </>
  );
}
