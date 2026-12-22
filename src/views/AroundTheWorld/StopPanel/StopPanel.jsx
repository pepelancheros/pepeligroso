import { formatArrival } from "../tripStops.js";

// Colors with their own value (not inherited from the stage) fade with it.
const MUTED_CLASSES = "space-transition space:text-space-muted";

const LABEL_CLASSES = `m-0 font-mono text-xs uppercase tracking-widest text-black-500/70 ${MUTED_CLASSES}`;

function UpcomingList({ stops }) {
  return (
    <div className="space-transition mt-4 border-0 border-t border-dashed border-black-500/40 pt-3 space:border-space-line md:mt-6 md:pt-4">
      <p className={LABEL_CLASSES}>Coming up</p>
      <ul className="m-0 mt-1 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 font-body text-sm md:mt-2">
        {stops.map((stop) => (
          <li key={stop.city}>
            {stop.city}, {stop.country}
            {stop.arrival && (
              <span className={`text-black-500/60 ${MUTED_CLASSES}`}>
                {" · "}
                <time dateTime={stop.arrival}>
                  {formatArrival(stop.arrival)}
                </time>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// One flown stop's text, hidden until the page timeline animates it (by
// data-stop-panel). The last panel also lists the upcoming stops.
export function StopPanel({ stop, stopIndex, upcomingStops }) {
  const isCurrent = stop.status === "current";

  return (
    <article
      data-stop-panel={stopIndex}
      // GSAP animates this element's transform: no Tailwind transform utilities.
      className="invisible [grid-area:1/1]"
    >
      {/* Tusker's caps rise above leading-none, hence the gap below. On
          phones the badge shares the country's line: the last panel is the
          tallest, and a row less keeps it clear of the plane. */}
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 md:mb-4 md:block">
        {isCurrent && (
          <p className="m-0 inline-block rounded-full bg-red-500 px-3 py-1 font-mono text-xs uppercase tracking-widest text-beige-500 text-shadow-none md:mb-3">
            We’re here
          </p>
        )}
        <p className="space-transition m-0 font-mono text-xs font-bold uppercase tracking-widest text-red-500 space:text-space-red">
          {stop.country}
        </p>
      </div>
      <h2 className="m-0 font-display text-5xl font-normal uppercase leading-none md:text-7xl">
        {stop.city}
      </h2>
      {stop.arrival && (
        <p className="m-0 mt-1 font-mono text-xs md:mt-2 md:text-sm">
          Arrived{" "}
          <time dateTime={stop.arrival}>{formatArrival(stop.arrival)}</time>
        </p>
      )}
      {stop.note && (
        <p className="m-0 mt-2 line-clamp-3 font-body text-sm leading-relaxed md:mt-4 md:line-clamp-none md:text-base">
          {stop.note}
        </p>
      )}
      {upcomingStops?.length > 0 && <UpcomingList stops={upcomingStops} />}
    </article>
  );
}
