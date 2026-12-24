const STATUS_ORDER = { visited: 0, current: 1, upcoming: 2 };

// Flags common worldTrip.js mistakes. Development only.
function warnAboutTrip(stops) {
  const warn = (message) => console.warn(`[worldTrip] ${message}`);

  stops.forEach((stop, i) => {
    if (!(stop.status in STATUS_ORDER)) {
      warn(`"${stop.city}" has status "${stop.status}"; use visited, current or upcoming.`);
    }
    const previous = stops[i - 1];
    if (previous && STATUS_ORDER[stop.status] < STATUS_ORDER[previous.status]) {
      warn(`"${stop.city}" (${stop.status}) comes after "${previous.city}" (${previous.status}). Order: visited, current, upcoming.`);
    }
  });

  if (stops.filter((stop) => stop.status === "current").length > 1) {
    warn("More than one stop is current.");
  }
  if (stops.length < 2 || stops.every((stop) => stop.status === "upcoming")) {
    warn("The globe needs at least two stops, one of them visited or current.");
  }
}

// Flown stops (visited + current) drive the scroll; upcoming ones are only
// drawn as a faint route after the last flown stop.
export function splitTrip(stops) {
  if (process.env.NODE_ENV !== "production") warnAboutTrip(stops);

  return {
    flownStops: stops.filter((stop) => stop.status !== "upcoming"),
    upcomingStops: stops.filter((stop) => stop.status === "upcoming"),
  };
}

const DAY_FORMAT = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "long",
  year: "numeric",
});
const MONTH_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});

// "2026-09-01" → "September 1, 2026", "2027-01" → "January 2027". Parsed by
// parts: new Date("2026-09-01") is UTC, still August 31 in Colombia.
export function formatArrival(arrival) {
  const [year, month, day] = arrival.split("-").map(Number);
  const date = new Date(year, month - 1, day || 1);
  return (day ? DAY_FORMAT : MONTH_FORMAT).format(date);
}
