#!/usr/bin/env python3
"""Genera assets/img/texture/craquelure.svg: un tile repetible de craquelado
(la red de grietas del barniz envejecido de una tabla al óleo).

Voronoi periódico sobre una grilla con jitter -> el tile empalma sin costuras.
Cada borde de celda se quiebra con desplazamientos de punto medio y algunos
se omiten o se cortan para que no parezca un panal.

Sin dependencias. Determinístico (semilla fija).
Uso: python3 scripts/build-craquelure.py
"""
import math
import random
from pathlib import Path

SIZE = 480          # lado del tile en px
GRID = 9            # celdas por lado (aprox.)
SEED = 1450         # año aproximado de la Mesa de los Pecados
DROP = 0.14         # proporción de grietas omitidas
CUT = 0.18          # proporción de grietas que no llegan a cerrar
BRANCHES = 0.35     # probabilidad de grieta secundaria por celda
OUT = Path(__file__).resolve().parent.parent / "assets/img/texture/craquelure.svg"

rng = random.Random(SEED)

# --- Puntos semilla con jitter, y sus copias periódicas -------------------
step = SIZE / GRID
base = []
for gy in range(GRID):
    for gx in range(GRID):
        base.append(((gx + 0.5 + rng.uniform(-0.42, 0.42)) * step,
                     (gy + 0.5 + rng.uniform(-0.42, 0.42)) * step))

copies = [(x + ox * SIZE, y + oy * SIZE)
          for ox in (-1, 0, 1) for oy in (-1, 0, 1) for x, y in base]


def clip(poly, p, q):
    """Recorta el polígono al semiplano más cercano a p que a q."""
    mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
    nx, ny = q[0] - p[0], q[1] - p[1]
    side = lambda v: (v[0] - mx) * nx + (v[1] - my) * ny  # <0: lado de p
    out = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        sa, sb = side(a), side(b)
        if sa <= 0:
            out.append(a)
        if (sa < 0) != (sb < 0) and sa != sb:
            t = sa / (sa - sb)
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


# --- Celdas de Voronoi de los puntos base ---------------------------------
cells = []
reach = step * 3
for p in base:
    r = reach
    poly = [(p[0] - r, p[1] - r), (p[0] + r, p[1] - r),
            (p[0] + r, p[1] + r), (p[0] - r, p[1] + r)]
    for q in copies:
        if q != p and abs(q[0] - p[0]) < reach and abs(q[1] - p[1]) < reach:
            poly = clip(poly, p, q)
    cells.append((p, poly))

# --- Bordes únicos (clave: punto medio módulo el tile) --------------------
edges = {}
for _, poly in cells:
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        if math.dist(a, b) < 1.5:
            continue
        a, b = sorted((a, b))
        key = (round(((a[0] + b[0]) / 2) % SIZE, 1) % SIZE,
               round(((a[1] + b[1]) / 2) % SIZE, 1) % SIZE)
        edges.setdefault(key, (a, b))


def jagged(a, b, r, depth=3, rough=0.11):
    """Quiebra el segmento con desplazamientos de punto medio."""
    pts = [a, b]
    for _ in range(depth):
        nxt = [pts[0]]
        for u, v in zip(pts, pts[1:]):
            d = math.dist(u, v)
            off = r.uniform(-rough, rough) * d
            nx, ny = -(v[1] - u[1]) / (d or 1), (v[0] - u[0]) / (d or 1)
            nxt += [((u[0] + v[0]) / 2 + nx * off, (u[1] + v[1]) / 2 + ny * off), v]
        pts = nxt
    return pts


strokes = []
for key, (a, b) in sorted(edges.items()):
    r = random.Random(f"{SEED}:{key}")   # misma grieta en todas sus copias
    if r.random() < DROP:
        continue
    if r.random() < CUT:                 # grieta que se apaga antes de cerrar
        t = r.uniform(0.45, 0.8)
        if r.random() < 0.5:
            b = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        else:
            a = (b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t)
    strokes.append(jagged(a, b, r))

# Grietas secundarias: nacen en un borde y se meten hacia el centro de la celda
for i, (p, poly) in enumerate(cells):
    r = random.Random(f"{SEED}:branch:{i}")
    if r.random() > BRANCHES or len(poly) < 3:
        continue
    j = r.randrange(len(poly))
    a, b = poly[j], poly[(j + 1) % len(poly)]
    t = r.uniform(0.3, 0.7)
    s = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    k = r.uniform(0.35, 0.65)
    e = (s[0] + (p[0] - s[0]) * k, s[1] + (p[1] - s[1]) * k)
    strokes.append(jagged(s, e, r, depth=2, rough=0.18))

# --- Copias periódicas que tocan el tile ----------------------------------
d = []
for pts in strokes:
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    for ox in (-SIZE, 0, SIZE):
        for oy in (-SIZE, 0, SIZE):
            if max(xs) + ox < -2 or min(xs) + ox > SIZE + 2:
                continue
            if max(ys) + oy < -2 or min(ys) + oy > SIZE + 2:
                continue
            seg = "L".join(f"{x + ox:.1f} {y + oy:.1f}" for x, y in pts)
            d.append("M" + seg)

path = "".join(d)
svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
    f'width="{SIZE}" height="{SIZE}" viewBox="0 0 {SIZE} {SIZE}">'
    f'<defs><path id="c" d="{path}" fill="none" stroke-linecap="round" stroke-linejoin="round"/></defs>'
    # Luz debajo y a la derecha, sombra encima: el borde se lee como hendidura.
    f'<use xlink:href="#c" href="#c" transform="translate(.9 .9)" stroke="#FFF7E6" stroke-width="1"/>'
    f'<use xlink:href="#c" href="#c" stroke="#1C1712" stroke-width=".8"/>'
    f'</svg>\n'
)
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(svg)
print(f"{OUT.relative_to(OUT.parents[3])}: {len(strokes)} grietas, {len(svg) / 1024:.1f} KB")
