# pepeligroso

Portafolio personal. React 18 + react-router-dom 7, bundle con webpack 5 + Babel. Deploy en Netlify.

- **Node 22** (`.nvmrc`, que Netlify también lee). Tailwind v4 exige Node ≥ 20: con 16/18 el build falla, y un `npm i` hecho con el npm de Node 16 no instala los binarios nativos de Tailwind.
- Rutas: `src/App.jsx` (`<Routes>` dentro del `<BrowserRouter>` de `src/main.jsx`). Una vista por carpeta en `src/views/<Nombre>/`.
- Scroll al navegar: `useScrollToTop` (`src/utilities/useScrollToTop.jsx`, llamado en `App.jsx`) abre cada página en scroll 0; atrás, adelante y recargar quedan en manos del navegador. No agregar `window.scrollTo` en las vistas para esto.
- Al cambiar `webpack.*.js` o `tripData.js` hay que reiniciar `npm run dev`: la configuración solo se lee al arrancar.
- Design system: `DESIGN_SYSTEM.md` (estado actual + propuesta de consolidación).
- **Idioma en código**: todo código, nombre de archivo y comentario nuevo va en inglés (componentes en PascalCase, una carpeta por vista o componente, hooks como `useX.jsx` en `src/utilities/`). Los comentarios en español que queden en archivos existentes se traducen a inglés cuando toque editarlos (por ejemplo, al migrar cada vista o componente de Sass a Tailwind).

### Estilos: migración de SCSS/BEM a Tailwind

- **Código nuevo va en Tailwind** (v4, vía `postcss-loader`). Configuración y tokens en `src/assets/tailwind.css` (bloque `@theme`). La paleta por defecto de Tailwind está desactivada: solo existen los colores de la marca (`bg-red-500` = `#a41623`, `text-beige-500`, `bg-photo-bg`...). Fuentes: `font-display`, `font-body`, `font-mono`.
- **El SCSS existente se migra de a poco**, una vista o componente por commit, cuando toque editarlo. Tokens SCSS en `src/assets/_variables.scss`, globales en `src/assets/main.scss`, `pxToRem` en `src/utilities/mixins.scss`. Mientras convivan, `_variables.scss` y `@theme` se mantienen sincronizados a mano.
- **Sin preflight** hasta terminar la migración: el reset global rompería Home y Photography. Al final se agrega `@import "tailwindcss/preflight.css" layer(base);`.
- **Cascada**: Tailwind vive en `@layer`, el SCSS no; el CSS sin capa gana. En un elemento con clase BEM y utilidad sobre la misma propiedad, gana la BEM. Al migrar un elemento, quitar su regla SCSS en el mismo cambio.
- Los `.css` de `src/` pasan por PostCSS; los `.scss` por sass-loader (Tailwind v4 no se combina con Sass); el CSS de `node_modules` no pasa por PostCSS.

## Around the world page

### Concepto

"La vuelta al mundo": un globo 3D que gira con el scroll mientras un avión recorre una ruta, y en cada parada aparecen fotos de ese lugar. `docs/prototypes/vuelta-al-mundo.html` es un prototipo funcional en HTML plano (Three.js r128 + GSAP): es la **referencia de comportamiento**, no código a copiar.

### Stack acordado

| Paquete | Versión | Para qué |
|---|---|---|
| `@react-three/fiber` | 8 | Three.js como componentes de React. La v9 exige React 19; estamos en 18.3.1 |
| `@react-three/drei` | 9 | Helpers de R3F (texturas, `Html`, `Line`, cámaras...). La v10 exige fiber 9 |
| `three` | `~0.173` | Compatible con los dos. Los peers piden ≥0.137, pero drei 9.122 (feb 2025) salió contra ~r173; `latest` (0.187) puede traer cambios que drei 9 no conoce |
| `gsap` + ScrollTrigger | 3 | Animación ligada al scroll |
| `@gsap/react` | 2 | `useGSAP`: crea las animaciones en un contexto que se limpia al desmontar |
| `lenis` | 1 | Scroll suave, sincronizado con ScrollTrigger |

### Estructura

- Ruta **`/around-the-world`**, en `src/views/AroundTheWorld/`.
- Se carga con **`React.lazy` + `<Suspense>`** desde `src/App.jsx`, para que three/R3F/drei queden en su propio chunk de webpack y Home y Photography no los descarguen.
- **Estilos en Tailwind** (ver la sección de migración). Es código nuevo: nada de `.scss` para esta página. Los colores dentro de la escena 3D (materiales, líneas) se pasan como strings hex en JS: tomarlos de la paleta de `src/assets/tailwind.css` y no inventar nuevos.
- **El texto visible de la página va en inglés**, también el contenido de `worldTrip.js` (más adelante se verá cómo hacerla multilenguaje).

### Imágenes y assets en webpack

`webpack.common.js` trata `png|svg|jpg|jpeg|gif` como `asset/inline`: todo se mete en el JS como base64. Sirve para íconos pequeños, pero no para fotos ni texturas. `webp` y los videos van como `asset/resource` y salen como archivos aparte. Para fotos o texturas en otro formato, usar `asset/resource`, y agregar `glb`/`hdr` si hacen falta.

- Alternativa para las fotos de cada parada: Cloudinary, como Photography (`cloudinaryDeliveryUrl` en `Photography.jsx`). Así no pasan por webpack.

### Textura del globo

- `src/assets/images/around-the-world/earth.webp` la usan el globo (`Globe.jsx`) y el mapa plano sin WebGL (`StaticRouteMap.jsx`).
- **Se regenera con `scripts/earth-texture/`** (`render.py` + `to_webp.py`; colores, contorno y desiertos en su README). Después hay que copiar el `earth.webp` resultante a la ruta de arriba. Si cambian las latitudes donde empieza el hielo, actualizar `MAP_TOP`/`MAP_BOTTOM` en `StaticRouteMap.jsx`.
- Luces: el prototipo (r128, sin gestión de color) usa ambiental 0.55 + direccional 0.75. En three 0.173 equivale a **sin luz ambiental y direccional 5.55**, medido lado a lado. No es ×π, porque ahora la luz se calcula en lineal y luego se codifica en sRGB.

### Intro: globo de escritorio

- Especificación en `docs/prototypes/desk-intro/SPEC.md` (secciones 1 y 2). Código en `src/views/AroundTheWorld/DeskStand/`: `DeskStand.jsx` (soporte 3D, libros y `placeBooks`) y `deskIntro.js` (fórmulas de la transición y cámara inicial).
- Los libros son `books.svg` en un `<img>` detrás del canvas, alineados cada frame con la base 3D. Si se redibuja el SVG, actualizar `BOOKS_SVG` (punto de apoyo y escala).
- Desviación del SPEC: la cámara inicial en celular es `(0, 0, 11.5)`, no `(0, −2.1, 11.5)`; con −2.1 el globo queda encima del título. Y en pantallas horizontales de menos de 500 px de alto (celular de lado) hay una tercera cámara, `SHORT_START`, para que el arco no quede bajo el navbar ni toque el título.
- El giro en reposo no se frena solo: sigue girando mientras estés en la intro. Es una excepción consciente a R-39 (sin control de pausa); `prefers-reduced-motion` sí lo detiene.

### Modo espacio

- SPEC §3. `getSpaceIntensity` (`deskIntro.js`) da `sp`; pasado `SPACE_MODE_THRESHOLD` la página activa el modo espacio.
- Estado en `App.jsx`: la página lo escribe con `useSpaceMode` (`src/utilities/useSpaceMode.jsx`, contexto; se apaga al desmontar) y el navbar lo recibe como prop `spaceMode`, que solo aplica en `/around-the-world`.
- Colores: tokens `space-*` y `star` en `@theme` (espejo en `_variables.scss` para el navbar). En la página, variante `space:` (activa con `data-space` en el escenario) + utilidad `space-transition` (0.7 s).
- Estrellas: `StarField/StarField.jsx`, canvas 2D dibujado desde el `useFrame` de `Globe.jsx`. El titileo y las fugaces no se detienen solos ni tienen control de pausa: excepción consciente a R-39, como el giro en reposo; `prefers-reduced-motion` sí los detiene.
- Desviación del SPEC: en espacio el halo no se atenúa a 0.07. Pasa de `blue-500` a `space-halo` (`#9fd3ea`) con opacidad 0.45; con el valor del SPEC no se veía sobre el fondo oscuro.

### Contenido de las paradas

- Datos reales en `src/data/worldTrip.js`; de prueba en `src/data/worldTripTest.js`. `tripData.js` (raíz) elige en el build: prueba en `npm run dev` y en ramas de Netlify distintas de `main` (variable `BRANCH`), reales en todo lo demás; `TRIP_DATA=real|test` lo fuerza.
- Cada parada tiene `status`: `visited`, `current` o `upcoming`. El scroll y el avión solo recorren las que no son `upcoming` (`splitTrip` en `tripStops.js`); las `upcoming` solo se dibujan como ruta punteada al final.
- Cómo agregar una parada y dónde subir sus fotos: `src/views/AroundTheWorld/README.md`.
- Fotos desde Cloudinary por public ID (`cloudinaryImageUrl` en `src/utilities/cloudinary.js`), recortadas a 4:5 y con `srcset`. Solo reciben URL cuando su parada está cerca (`photosRequested` en `AroundTheWorld.jsx`).
- Panel y polaroids son tweens del mismo timeline con scrub que mueve `t`, ubicados en unidades de viaje (`getStopStart`). Se seleccionan con `data-stop-panel` y `data-polaroid`.

### Tests

No hay test runner configurado (sin script `test`, sin Jest/Vitest, sin archivos `*.test.*`). La verificación hoy es `npm run build` y revisar en el navegador.

### Regla de trabajo

Estoy aprendiendo animación y 3D: **explícame los conceptos nuevos mientras trabajas** (escena/cámara/renderer, coordenadas esféricas, `useFrame`, timelines y scrub de ScrollTrigger, etc.). Qué es, por qué se usa aquí y cómo encaja con lo anterior. Breve, pero sin asumir que ya lo sé.
