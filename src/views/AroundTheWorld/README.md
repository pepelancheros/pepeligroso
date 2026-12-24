# La vuelta al mundo: agregar una parada

Todo el contenido sale de [`src/data/worldTrip.js`](../../data/worldTrip.js). Agregar una parada es agregar un objeto al array, **en el orden del viaje**. No hay que tocar código.

## Datos reales y de prueba

| Archivo | Dónde se usa |
|---|---|
| `src/data/worldTrip.js` | **Reales.** Producción (`main`) y `npm run build` en tu computador. |
| `src/data/worldTripTest.js` | **De prueba.** `npm run dev` y las ramas que no son `main` en Netlify, como `staging`. |

Lo decide `tripData.js`, en la raíz del repo. Para ver los reales en desarrollo: `TRIP_DATA=real npm run dev`.

## Campos

**Los textos van en inglés** (`country`, `note`, `caption`, `alt`), como el resto de la página. Las fechas se muestran en inglés solas ("September 20, 2026").

```js
{
  city: "Lisbon",                 // obligatorio, en inglés
  country: "Portugal",            // obligatorio, en inglés
  lat: 38.72,                     // obligatorio, grados decimales (sur = negativo)
  lon: -9.14,                     // obligatorio, grados decimales (oeste = negativo)
  status: "current",              // obligatorio: "visited" | "current" | "upcoming"
  arrival: "2027-02-03",          // opcional: "AAAA-MM-DD", o "AAAA-MM" si no sabes el día
  note: "Tram 28 and pastéis.",   // opcional: una o dos líneas, en inglés
  photos: [                       // opcional
    { publicId: "DSC01234_ab12cd", caption: "Alfama", alt: "Alfama streets at sunset" },
  ],
}
```

Las coordenadas se sacan de Google Maps: clic derecho sobre la ciudad y copiar el primer número (lat) y el segundo (lon).

## Estados

| Estado | Qué se ve |
|---|---|
| `visited` | El avión pasa por ahí. Panel con país, ciudad, fecha y nota, y polaroids con las fotos. |
| `current` | Igual que `visited`, más un marcador con pulso en el globo y la etiqueta "We’re here". El scroll termina ahí, con el avión estacionado. |
| `upcoming` | Sin scroll, sin panel y sin fotos. Al final aparece una ruta punteada y tenue hasta ella, y su nombre en la lista "Coming up". |

Reglas:

- El orden de la lista debe ser primero las `visited`, luego como mucho una `current` y al final las `upcoming`.
- Tiene que haber al menos dos paradas, y una de ellas `visited` o `current`. Si solo hay una que no sea `upcoming` (antes del primer vuelo), el avión queda estacionado ahí, mirando hacia la primera `upcoming`.
- **Al llegar a una ciudad nueva**, la que era `current` pasa a `visited` y la nueva (si era `upcoming`, ya está en la lista) pasa a `current`.

En desarrollo (`npm run dev`), la consola avisa con `[worldTrip] ...` si algo de esto no se cumple.

## Fotos

1. Súbelas a Cloudinary (cuenta `dsiqjkgaw`) en una carpeta como `around-the-world/lisbon`. **No les pongas el tag `photography`**: con ese tag también saldrían en /photography. Si la foto ya está en `photography/<país>`, no hace falta subirla otra vez: usa su public ID.
2. En el Media Library, abre la foto y copia el **public ID** (por ejemplo `DSC01234_ab12cd`, con el sufijo que agrega Cloudinary). No necesitas la carpeta, la versión ni la extensión.
3. Ponlo en `photos` como `{ publicId: "..." }`. `caption` es el texto bajo la polaroid; sin él se muestra la ciudad. `alt` describe la foto para lectores de pantalla; sin él se usa el caption.

Se muestran hasta 4 fotos por parada (3 en el teléfono). No importa si son horizontales o verticales: Cloudinary las recorta a 4:5 eligiendo la parte importante (`g_auto`). Una parada sin fotos funciona igual, solo se ve el panel.

Las fotos no se descargan al abrir la página. Cada parada pide las suyas cuando el avión va hacia ella o hacia la anterior.
