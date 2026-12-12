// Temporary plane, seen from above with the nose up (rotation 0 = flying
// toward the top of the screen).
function PlaneIcon() {
  return (
    <svg viewBox="0 0 100 100" className="block size-full" aria-hidden="true">
      <g className="stroke-black-500" strokeWidth="2.5" strokeLinejoin="round">
        <path className="fill-red-500" d="M44 40 L6 60 L6 66 L44 56Z" />
        <path className="fill-red-500" d="M56 40 L94 60 L94 66 L56 56Z" />
        <path className="fill-red-500" d="M46 78 L32 88 L32 93 L47 88Z" />
        <path className="fill-red-500" d="M54 78 L68 88 L68 93 L53 88Z" />
        <path
          className="fill-beige-500"
          d="M50 5 C57 5 58 18 58 30 L57 76 C57 85 54 91 50 95 C46 91 43 85 43 76 L42 30 C42 18 43 5 50 5Z"
        />
        <ellipse className="fill-blue-300" cx="50" cy="22" rx="5" ry="7" />
      </g>
    </svg>
  );
}

/**
 * HTML layer over the canvas: the plane never moves, the globe turns under
 * it. Tailwind centers both elements (left/top 50% + the `translate`
 * property); the globe's frame loop writes `transform` (heading, size, bank)
 * and `opacity`.
 * The two stack: `translate` runs before `transform`. So never put a
 * transform utility (rotate-*, scale-*) here, it would be overwritten.
 */
export function Plane({ planeRef, shadowRef }) {
  return (
    <>
      <div
        ref={shadowRef}
        className="pointer-events-none absolute left-1/2 top-1/2 size-18 -translate-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(0_0_0/0.45),transparent)] opacity-0 will-change-transform md:size-20"
      />
      <div
        ref={planeRef}
        className="pointer-events-none absolute left-1/2 top-1/2 size-23 -translate-1/2 opacity-0 will-change-transform md:size-28"
      >
        <PlaneIcon />
      </div>
    </>
  );
}
