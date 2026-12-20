"""Genera la textura equirectangular ilustrada de la Tierra para el globo de /around-the-world.

Requisitos: Python 3, pip install cairocffi numpy opencv-python
Datos: land110.json (Natural Earth 110m, desde el paquete npm world-atlas, dominio público)

Uso:
  python3 render.py 4096            -> earth.png (4096 x 2048)
  python3 to_webp.py                -> earth.webp (sin pérdida)
Variables opcionales: TOL (simplificación de costas, grados), MINA (área mínima de islas),
MODE=masks|line (máscaras para ajustar colores en un shader).
"""
import json, math, os, random, sys
import cairocffi as cairo

W = int(sys.argv[1]) if len(sys.argv) > 1 else 4096
H = W // 2
S = W / 4096  # escala para grosores

# Paleta final: colores base (océano #63ABCA, tierra #72B224,
# desierto #F0BB66, hielo #F4F0E4) con saturación 84 % y brillo 82 % ya aplicados.
P = {  # paleta
    'ocean': (0x58, 0x8a, 0x9f), 'green': (0x61, 0x8d, 0x2c), 'yellow': (0xbf, 0x9a, 0x60),
    'ice': (0xc8, 0xc5, 0xbd), 'line': (0x1d, 0x22, 0x24),
}
MODE = os.environ.get('MODE', 'color')
if MODE == 'masks':  # R = tierra, G = desierto, B = hielo (el shader mezcla los colores)
    P.update(ocean=(0, 0, 0), green=(255, 0, 0), yellow=(255, 255, 0), ice=(255, 0, 255), line=(255, 0, 255))
elif MODE == 'line':  # R = contorno
    P.update(ocean=(0, 0, 0), green=(0, 0, 60), yellow=(0, 0, 60), ice=(0, 0, 60), line=(255, 0, 0))
def rgb(k, a=1): c = P[k]; return (c[0] / 255, c[1] / 255, c[2] / 255, a)
X = lambda lon: (lon + 180) / 360 * W
Y = lambda lat: (90 - lat) / 180 * H

def ring_area(r):
    return abs(sum(r[i][0] * r[i - 1][1] - r[i - 1][0] * r[i][1] for i in range(len(r)))) / 2

def on_seam(p):
    m = (p[0] + 180) % 360
    return m < 1e-6 or m > 360 - 1e-6 or p[1] < -80

def seam_seg(a, b):
    return (on_seam(a) and on_seam(b))

def simplify(pts, tol):
    # Douglas-Peucker sobre la polilínea (iterativo)
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        ax, ay = pts[i]; bx, by = pts[j]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy) or 1e-9
        best, k = -1, -1
        for m in range(i + 1, j):
            d = abs(dy * (pts[m][0] - ax) - dx * (pts[m][1] - ay)) / L
            if d > best: best, k = d, m
        if best > tol: keep[k] = True; stack += [(i, k), (k, j)]
    return [p for p, f in zip(pts, keep) if f]

def smooth(r, tol=None, it=4):
    tol = TOL if tol is None else tol
    # anillo cerrado: se parte en el punto más lejano al inicio y se simplifica cada mitad
    k = max(range(len(r)), key=lambda i: (r[i][0] - r[0][0]) ** 2 + (r[i][1] - r[0][1]) ** 2)
    pts = simplify(r[:k + 1], tol)[:-1] + simplify(r[k:], tol)
    if len(pts) < 4: pts = r
    for _ in range(it):
        out = []
        for i in range(len(pts) - 1):
            a, b = pts[i], pts[i + 1]
            if seam_seg(a, b): out += [a, b]; continue
            if on_seam(a): out.append(a)
            out.append([.75 * a[0] + .25 * b[0], .75 * a[1] + .25 * b[1]])
            out.append([.25 * a[0] + .75 * b[0], .25 * a[1] + .75 * b[1]])
            if on_seam(b): out.append(b)
        out.append(out[0])
        pts = out
    return pts

SRC = os.environ.get('LAND', 'land110.json'); TOL = float(os.environ.get('TOL', '.15')); MINA = float(os.environ.get('MINA', '.3'))
geo = json.load(open(SRC))['features'][0]['geometry']
polys = geo['coordinates'] if geo['type'] == 'MultiPolygon' else [geo['coordinates']]
rings = []  # (ring, is_hole)
for poly in polys:
    for k, r in enumerate(poly):
        a = ring_area(r)
        if (k == 0 and a >= MINA) or (k > 0 and a >= 1.5):
            # desenrolla el antimeridiano para que no haya saltos de -180 a 180
            u, off = [list(r[0])], 0
            for i in range(1, len(r)):
                d = r[i][0] - r[i - 1][0]
                if d > 180: off -= 360
                elif d < -180: off += 360
                u.append([r[i][0] + off, r[i][1]])
            rings.append(u if min(p[1] for p in u) < -60 else smooth(u))

surf = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H)
c = cairo.Context(surf)
c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_line_cap(cairo.LINE_CAP_ROUND)

def land_path(dx=0):
    c.new_path()
    for r in rings:
        c.move_to(X(r[0][0]) + dx, Y(r[0][1]))
        for lon, lat in r[1:]: c.line_to(X(lon) + dx, Y(lat))
        c.close_path()

def each_copy(fn):
    for dx in (-W, 0, W): fn(dx)

rnd = random.Random(7)
def blob(lon, lat, rx, ry, seed, n=64, wob=.22):
    r = random.Random(seed)
    ph = [r.uniform(0, 6.28) for _ in range(4)]
    c.new_path()
    for i in range(n + 1):
        t = i / n * 2 * math.pi
        k = 1 + wob * (.5 * math.sin(2 * t + ph[0]) + .3 * math.sin(3 * t + ph[1]) + .2 * math.sin(5 * t + ph[2]) + .12 * math.sin(9 * t + ph[3]))
        x, y = X(lon + rx * k * math.cos(t)), Y(lat + ry * k * math.sin(t))
        (c.move_to if i == 0 else c.line_to)(x, y)
    c.close_path()

# 1. océano: un solo azul
c.set_source_rgba(*rgb('ocean')); c.paint()

# 4. tierra: verde base, con todo lo demás recortado a la tierra
def clip_land():
    c.new_path()
    for dx in (-W, 0, W):
        for r in rings:
            c.move_to(X(r[0][0]) + dx, Y(r[0][1]))
            for lon, lat in r[1:]: c.line_to(X(lon) + dx, Y(lat))
            c.close_path()
    c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)

c.save(); clip_land(); c.clip()
c.set_source_rgba(*rgb('green')); c.paint()
# zonas secas: un solo amarillo, solo los desiertos grandes
dry = [(10, 23, 28, 9), (47, 24, 10, 7), (92, 41, 16, 5), (132, -25, 14, 8),
       (20, -24, 6, 5), (-111, 32, 7, 5), (-68, -45, 4, 6), (-70, -23, 2.2, 5)]
c.set_source_rgba(*rgb('yellow'))
for i, b in enumerate(dry): blob(*b, 300 + i, wob=.16); c.fill()
# hielo
c.set_source_rgba(*rgb('ice'))
for r in rings:  # Groenlandia completa en hielo
    lo = sum(p[0] for p in r) / len(r); la = sum(p[1] for p in r) / len(r)
    if -55 < lo < -30 and 65 < la < 80 and len(r) > 200:
        for dx in (-W, 0, W):
            c.new_path(); c.move_to(X(r[0][0]) + dx, Y(r[0][1]))
            for p in r[1:]: c.line_to(X(p[0]) + dx, Y(p[1]))
            c.close_path(); c.fill()
c.rectangle(0, Y(-60), W, H); c.fill()
c.rectangle(0, 0, W, Y(77)); c.fill()
c.restore()
# el polígono antártico termina en -85°: se completa el polo sur
# las barreras de hielo (Ross, Weddell) no vienen en los datos: se rellenan bajo -78°
import numpy as np
surf.flush()
buf = np.frombuffer(surf.get_data(), np.uint8).reshape(H, surf.get_stride() // 4, 4)[:, :W]
yb = int(Y(-78)); row = buf[yb - 2, :, :3].astype(int)
oc = np.array(P['ocean'][::-1])
open_sea = np.abs(row - oc).sum(1) < 30
c.set_source_rgba(*rgb('ice')); c.rectangle(0, yb, W, H); c.fill()
c.set_source_rgba(*rgb('line')); c.set_line_width(4 * S); c.new_path()
x = 0
while x < W:
    if open_sea[x]:
        x0 = x
        while x < W and open_sea[x]: x += 1
        c.move_to(x0, yb); c.line_to(x, yb)
    x += 1
c.stroke()

# 5. contorno grueso (sin trazar los cortes del antimeridiano ni el borde polar)
seam = lambda a, b: seam_seg(a, b) and (abs(a[0]-b[0]) > 1e-6 or abs(a[1]-b[1]) > 1e-6 or True)
if MODE == 'masks': surf.write_to_png(os.environ.get('OUT', 'earth.png')); sys.exit()
c.save(); c.rectangle(0, 0, W, yb); c.clip()
c.set_source_rgba(*rgb('line')); c.set_line_width(4 * S)
for dx in (-W, 0, W):
    c.new_path()
    for r in rings:
        pen = False
        for i in range(1, len(r)):
            a, b = r[i - 1], r[i]
            if seam(a, b): pen = False; continue
            if not pen: c.move_to(X(a[0]) + dx, Y(a[1])); pen = True
            c.line_to(X(b[0]) + dx, Y(b[1]))
    c.stroke()
c.restore()

surf.write_to_png(os.environ.get('OUT', 'earth.png'))
print('ok', W, H, len(rings), 'rings')
