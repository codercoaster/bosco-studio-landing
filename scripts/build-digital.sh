#!/usr/bin/env bash
# Genera las imágenes optimizadas (WebP) de la sección 05 Desarrollo digital
# a partir de los mockups generados con IA (img1-img4.png, 1536x1024).
#
# Requiere: ImageMagick (magick) y cwebp.
# Uso:      ./scripts/build-digital.sh [carpeta_de_originales]   (default: ~/Downloads)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="${1:-$HOME/Downloads}"
OUT="$ROOT/assets/img/digital"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"

# $1 original, $2 slug, $3 relación (ej. 4:3), $4 posición del recorte (0-1), $5.. anchos
# Recorta el lado que sobre (ancho o alto) para llegar a la relación pedida.
build() {
  local in="$SRC/$1" slug="$2" ratio="$3" pos="$4"; shift 4
  local rw="${ratio%%:*}" rh="${ratio##*:}"
  magick "$in" -auto-orient -colorspace sRGB -strip \
    -crop "%[fx:w/h>$rw/$rh ? round(h*$rw/$rh) : w]x%[fx:w/h>$rw/$rh ? h : round(w*$rh/$rw)]+%[fx:w/h>$rw/$rh ? round((w-h*$rw/$rh)*$pos) : 0]+%[fx:w/h>$rw/$rh ? 0 : round((h-w*$rh/$rw)*$pos)]" +repage \
    "$TMP/$slug.png"
  for w in "$@"; do
    magick "$TMP/$slug.png" -resize "${w}x" "$TMP/$slug-$w.png"
    cwebp -quiet -q 74 -m 6 -sharp_yuv "$TMP/$slug-$w.png" -o "$OUT/$slug-$w.webp"
  done
}

build img1.png sitios      16:10 0.5 1000 1536
build img2.png web-design  4:3   0.5 600 1000
build img3.png ecommerce   4:3   0.5 600 1000
build img4.png experiencia 4:3   0.5 600 1000

du -h "$OUT"/*
