# Textura del globo (around-the-world)

`earth.webp` es el mapa ilustrado del globo: proyección equirectangular 4096×2048, costas reales simplificadas (Natural Earth 110m), contorno grueso y paleta plana.

## Paleta final
| Zona | Color base | Color final (sat. 84 %, brillo 82 %) |
|---|---|---|
| Océano | #63ABCA | #588A9F |
| Tierra | #72B224 | #618D2C |
| Desierto | #F0BB66 | #BF9A60 |
| Hielo | #F4F0E4 | #C8C5BD |
| Contorno | #1D2224 | #1D2224 |

Sombra 3D al 100 %: MeshToonMaterial con gradientMap de 3 tonos (110, 190, 255), luz ambiental 0.55 y direccional 0.75 en (-3, 2.5, 4), medidos en el prototipo (three r128, sin gestión de color).
En la página (three 0.173, gestión de color activa, `flat`) el equivalente es sin luz ambiental y direccional 5.55 (error medio ~2/255 frente al prototipo).

Tras regenerar, copiar `earth.webp` a `src/assets/images/around-the-world/earth.webp`.

## Regenerar
```
pip install cairocffi numpy opencv-python
python3 render.py 4096
python3 to_webp.py
```
Para cambiar colores, grosor del contorno (`set_line_width(4 * S)`) o las zonas de desierto (lista `dry`), edita `render.py`.
