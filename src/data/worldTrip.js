// The real trip, the one production shows (test stops: worldTripTest.js).
// Stops in flight order. Fields and rules: src/views/AroundTheWorld/README.md.
//   city, country, note   English text. note is optional.
//   lat, lon              Decimal degrees, south and west negative.
//   status                "visited" | "current" | "upcoming", in that order.
//   arrival               Optional. "YYYY-MM-DD" or "YYYY-MM".
//   photos                Optional. [{ publicId, caption?, alt? }], up to 4.
export const worldTrip = [
  {
    city: "Bogotá",
    country: "Colombia",
    lat: 4.71,
    lon: -74.07,
    status: "current",
  },
  {
    city: "Cocoa Beach",
    country: "Florida, USA",
    lat: 28.32,
    lon: -80.61,
    status: "upcoming",
  },
];
