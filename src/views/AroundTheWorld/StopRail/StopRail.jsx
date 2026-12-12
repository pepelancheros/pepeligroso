import { getStopMidpoint } from "../tripTimeline.js";

// The fill bar is animated by the parent through fillRef. Keep Tailwind
// transform classes off it: they set `scale`/`translate`, which stack with GSAP's `transform`.
export function StopRail({
  stops,
  tripLength,
  reachedCount,
  activeStop,
  fillRef,
  onSelectStop,
}) {
  return (
    <nav
      aria-label="Stops"
      className="absolute inset-x-[max(5vw,16px)] bottom-4 h-11"
    >
      <div className="absolute inset-x-0 top-[21px] h-0.5 bg-black-500/30" />
      <div
        ref={fillRef}
        className="absolute inset-x-0 top-[21px] h-0.5 origin-left bg-red-500"
      />

      {stops.map((stop, i) => {
        const isReached = i < reachedCount;
        const isActive = i === activeStop;

        return (
          <button
            key={stop.city}
            type="button"
            onClick={() => onSelectStop(i)}
            aria-label={`Go to ${stop.city}`}
            aria-current={isActive ? "step" : undefined}
            // Position comes from the data, so it can't be a Tailwind class.
            style={{ left: `${(getStopMidpoint(i) / tripLength) * 100}%` }}
            className="group absolute top-0 -ml-[22px] size-11 cursor-pointer rounded-full border-0 bg-transparent p-0 outline-offset-[-6px] focus-visible:outline-2 focus-visible:outline-black-500"
          >
            <span
              className={`absolute left-1/2 top-1/2 -ml-1.5 -mt-1.5 size-3 rounded-full border-2 transition-[scale,background-color,border-color] duration-200 motion-reduce:transition-none ${
                isReached
                  ? "border-red-500 bg-red-500"
                  : "border-black-500/60 bg-beige-500"
              } ${isActive ? "scale-150" : ""}`}
            />
            <span
              className={`absolute bottom-full left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-sm bg-black-500 px-1.5 py-0.5 font-body text-xs text-beige-500 transition-opacity duration-200 motion-reduce:transition-none md:block ${
                isActive
                  ? "opacity-100"
                  : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
              }`}
            >
              {stop.city}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
