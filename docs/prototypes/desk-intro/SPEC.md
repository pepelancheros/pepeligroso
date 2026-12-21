# Intro "globo de escritorio" + fondo espacio — especificación

Referencia visual: `prototype.html` (ábrelo con un servidor local, p. ej. `npx serve .`, porque carga `earth-masks.webp` y `earth-line.webp`). Las hojas de contactos muestran la secuencia.

El prototipo usa three r128 sin gestión de color; el sitio usa three 0.173 + React Three Fiber. Los valores de luz y color se ajustan comparando lado a lado, igual que con la textura del globo.

## 1. Escena del escritorio (estado inicial)

Unidades: el globo tiene radio 1, centrado en el origen.

- **Inclinación del eje**: un grupo padre del globo con `rotation.z = 23.4°`. El globo gira dentro de ese grupo.
- **Contorno del globo**: esfera radio 1.012, `MeshBasicMaterial` color `#1D2224`, `side: BackSide`.
- **Arco (meridiano)**: `TorusGeometry(1.1, 0.034, 12, 120, 225°)` con `rotation.z = -120°`, dentro de un grupo con la misma inclinación que el eje. Contorno: el mismo toro con tubo 0.05, negro, `BackSide`.
- **Pivotes**: cilindros `(0.028, 0.028, 0.16)` en y = ±1.06 dentro del grupo del arco (contorno: radio 0.042, alto 0.18).
- **Pie**: cilindro `(0.04, 0.05, 0.42)` en y = −1.32. **Base**: cilindro `(0.26, 0.46, 0.14, 40)` en y = −1.55. Ambos con contorno `BackSide`.
- Material del soporte: `MeshToonMaterial` color `#2B3437`, el mismo gradientMap de 3 tonos del globo.
- **Libros**: NO son 3D. Son `books.svg` (viewBox 600×300), en una capa HTML **detrás** del canvas WebGL (el canvas es transparente), para que la base 3D se apoye encima.

### Alinear el SVG de los libros con la base 3D (cada frame)
El punto `(262, 94)` del SVG corresponde al punto 3D `(0, −1.62 + desk.position.y, 0)`, y 172 unidades del SVG equivalen a 1 unidad del mundo.

```js
const p0 = new Vector3(0, anchorY, 0).project(camera);
const p1 = new Vector3(1, anchorY, 0).project(camera);
const x0 = (p0.x + 1) / 2 * W, y0 = (1 - p0.y) / 2 * H;
const pxPerUnit = (p1.x - p0.x) / 2 * W;
const s = pxPerUnit / 172;
el.style.transform = `translate(${x0 - 262 * s}px, ${y0 - 94 * s}px) scale(${s})`; // transform-origin: 0 0; width: 600px
```

### Cámara al inicio
- Escritorio (aspect > 1): cámara en `(-1.9, -0.75, 8.6)` mirando a `(-1.9, -0.75, 0)`, de modo que el globo queda a la derecha y el título a la izquierda.
- Celular (aspect ≤ 1): `(0, -2.1, 11.5)` mirando a `(0, -2.1, 0)`: el globo queda abajo del título.
- En reposo el globo gira despacio solo (0.25 rad/s), aunque no haya scroll.

## 2. Transición (fase intro de la línea de tiempo)

La fase intro dura **2 unidades** de `t` (antes 1). `k` = progreso de la intro, de 0 a 1. `ease` = easeInOutQuad.

| Qué | Fórmula |
|---|---|
| Soporte y libros bajan y se desvanecen | `dk = ease(clamp((k − 0.10) / 0.40))`; `desk.position.y = −3.2·dk`; opacidad `1 − dk` (3D y SVG) |
| El eje se endereza | `tk = ease(clamp((k − 0.15) / 0.50))`; inclinación `23.4°·(1 − tk)` (globo y arco) |
| Cámara se acerca y el globo gira hasta Bogotá | `e = ease(clamp((k − 0.20) / 0.80))`; distancia `lerp(8.6, near, e)` (celular 11.5); offset de cámara `× (1 − e)`; rotación extra del globo `(1 − e)·(2.4 + tiempo·0.25)`; latitud `× e` |
| Título de la intro | opacidad `1 − clamp(k·2.2)`, sube 40 px |
| Avión y panel de la parada | aparecen con `clamp((k − 0.78) / 0.22)` |

Al terminar la intro el soporte se oculta (`visible = false`) y la escena sigue exactamente como antes.

## 3. Fondo espacio (opcional, decisión de diseño)

- Intensidad `sp = clamp((k − 0.6) / 0.3)` durante la intro; `1` durante todo el viaje.
- Cuando `sp > 0.5` se activa el modo espacio en **toda la página, incluido el navbar** (clase en `<html>`), con transición de 0.7 s en fondos, textos y bordes:
  - fondo `#07090D`, texto `#EFE5DF`, texto secundario `#9AA3A8`, rojo de marca aclarado `#EF5A62`, bordes `rgba(239,229,223,.2)`.
- **El modo espacio solo existe en esta página**: el navbar recibe el estado desde la página (prop, contexto o clase en `<html>`) y Home y Photography no cambian.
- **La página no sigue el modo oscuro del sistema**: siempre empieza en beige. Su único "modo oscuro" es el espacio.
- Halo del globo: opacidad `0.22·(1 − sp) + 0.07·sp`.

### Estrellas (canvas 2D detrás del WebGL, opacidad = `sp`)
- 260 estrellas, posición aleatoria fija (semilla), radio `0.4 + rand³·1.4` px, color `#F4F0E4`.
- Titileo: `tw = 0.5 + 0.5·sin(t·vel + fase)`, con vel entre 0.6 y 3.0; el 30 % usa `tw⁴` (destello corto). Alfa `0.25 + 0.75·tw`.
- Paralaje: desplazamiento horizontal `−rotaciónY_del_globo · 18` px, con módulo del ancho.
- **Estrellas fugaces**: solo si `sp > 0.8`; probabilidad por frame `dt / 4.5` (una cada ~4–5 s). Salen del 75 % derecho y del 45 % superior, en ángulo de 200–225°, a 950 px/s, con vida de 0.7–1.1 s, cola de 160 px con degradado, grosor 1.8 px y opacidad `sin(π·vida)`.
- `prefers-reduced-motion`: estrellas fijas (alfa 0.7) y sin fugaces.
- pixelRatio del canvas limitado a 2.
