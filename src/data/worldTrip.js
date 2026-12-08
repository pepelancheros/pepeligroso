// Stops in flight order. lat/lon in decimal degrees, south and west negative.
// Photos get a Cloudinary `publicId` later, like Photography.
export const worldTrip = [
  {
    name: "Bogotá",
    country: "Colombia",
    lat: 4.71,
    lon: -74.07,
    note: "Punto de partida. Maletas listas y el mapa abierto.",
    photos: [
      { caption: "Monserrate al amanecer" },
      { caption: "Último tinto en casa" },
      { caption: "Despedida en El Dorado" },
    ],
  },
  {
    name: "Cocoa Beach",
    country: "Florida, EE. UU.",
    lat: 28.32,
    lon: -80.61,
    note: "Playa, cohetes en Cabo Cañaveral y el Atlántico enfrente.",
    photos: [
      { caption: "El muelle de Cocoa Beach" },
      { caption: "Un lanzamiento a lo lejos" },
      { caption: "Surf al amanecer" },
    ],
  },
  {
    name: "Nueva York",
    country: "EE. UU.",
    lat: 40.71,
    lon: -74.01,
    note: "Rascacielos, metro y caminar hasta que duelan los pies.",
    photos: [
      { caption: "Puente de Brooklyn" },
      { caption: "Central Park en otoño" },
      { caption: "Metro a medianoche" },
    ],
  },
  {
    name: "Valencia",
    country: "España",
    lat: 39.47,
    lon: -0.38,
    note: "Paella de verdad y la Ciudad de las Artes.",
    photos: [
      { caption: "Ciudad de las Artes y las Ciencias" },
      { caption: "Paella en la Malvarrosa" },
      { caption: "Jardín del Turia" },
    ],
  },
  {
    name: "Barcelona",
    country: "España",
    lat: 41.39,
    lon: 2.17,
    note: "Gaudí en cada esquina y el mar al final de la calle.",
    photos: [
      { caption: "Sagrada Familia" },
      { caption: "Callejones del Gótico" },
      { caption: "Barceloneta al atardecer" },
    ],
  },
  {
    name: "Berlín",
    country: "Alemania",
    lat: 52.52,
    lon: 13.4,
    note: "Historia, arte urbano y la siguiente parada por definir.",
    photos: [
      { caption: "East Side Gallery" },
      { caption: "Puerta de Brandeburgo" },
      { caption: "Café en Kreuzberg" },
    ],
  },
];
