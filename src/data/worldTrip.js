// Stops in flight order. Fields and rules: src/views/AroundTheWorld/README.md.
//   city, country, note   English text.
//   lat, lon              Decimal degrees, south and west negative.
//   status                "visited" | "current" | "upcoming", in that order.
//   arrival               Optional. "YYYY-MM-DD" or "YYYY-MM".
//   photos                Optional. [{ publicId, caption?, alt? }], up to 4.
//
// PLACEHOLDERS: photos from photography/guatemala and made-up dates.
export const worldTrip = [
  {
    city: "Bogotá",
    country: "Colombia",
    lat: 4.71,
    lon: -74.07,
    status: "visited",
    arrival: "2026-09-01",
    note: "Starting point. Bags packed and the map wide open.",
    photos: [
      { publicId: "DSC08587_o7ykxy", alt: "Placeholder photo from Guatemala" },
      { publicId: "DSC08646_nchlwt", alt: "Placeholder photo from Guatemala" },
      { publicId: "DSC08746_la3fuh", alt: "Placeholder photo from Guatemala" },
    ],
  },
  {
    city: "Cocoa Beach",
    country: "Florida, USA",
    lat: 28.32,
    lon: -80.61,
    status: "visited",
    arrival: "2026-09-20",
    note: "Beach days, rockets over Cape Canaveral and the Atlantic up front.",
    photos: [
      { publicId: "DSC08763_pqmdf2", alt: "Placeholder photo from Guatemala" },
      { publicId: "DSC09012_ym8ycf", alt: "Placeholder photo from Guatemala" },
      { publicId: "DSC09084_u84a3m", alt: "Placeholder photo from Guatemala" },
    ],
  },
  {
    city: "New York",
    country: "USA",
    lat: 40.71,
    lon: -74.01,
    status: "visited",
    arrival: "2026-10-08",
    note: "Skyscrapers, the subway and walking until our feet gave out.",
    photos: [
      { publicId: "DSC08791_gkovfl", alt: "Placeholder photo from Guatemala" },
      { publicId: "DSC08778_fx9dem", alt: "Placeholder photo from Guatemala" },
      { publicId: "DSC08631_quxlnb", alt: "Placeholder photo from Guatemala" },
    ],
  },
  {
    city: "Valencia",
    country: "Spain",
    lat: 39.47,
    lon: -0.38,
    status: "visited",
    arrival: "2026-10-30",
    note: "Real paella and the City of Arts and Sciences.",
    photos: [
      { publicId: "DSC09077_dd4fd3", alt: "Placeholder photo from Guatemala" },
      { publicId: "DSC08433_wxqzwp", alt: "Placeholder photo from Guatemala" },
      {
        publicId:
          "dji_fly_20230418_063648_75_1681821419463_photo_optimized_pqesj5",
        alt: "Placeholder photo from Guatemala",
      },
      { publicId: "DSC08973_iuw8d8", alt: "Placeholder photo from Guatemala" },
    ],
  },
  {
    city: "Barcelona",
    country: "Spain",
    lat: 41.39,
    lon: 2.17,
    status: "current",
    arrival: "2026-11-25",
    note: "Gaudí on every corner and the sea at the end of the street.",
    photos: [
      { publicId: "DSC08900_vkbpx8", alt: "Placeholder photo from Guatemala" },
      { publicId: "DSC08917_fmusrl", alt: "Placeholder photo from Guatemala" },
    ],
  },
  {
    city: "Berlin",
    country: "Germany",
    lat: 52.52,
    lon: 13.4,
    status: "upcoming",
    arrival: "2027-01",
  },
];
