#!/usr/bin/env bash
# Genera las fotos optimizadas (WebP) de la sección 04 Audiovisual
# a partir de los originales de backstage (DSC_*.jpg, ~4000x6000).
#
# Requiere: ImageMagick (magick) y cwebp.
# Uso:      ./scripts/build-photos.sh [carpeta_de_originales]   (default: raíz del repo)
# Los originales pesan 10-15 MB cada uno: no se commitean.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="${1:-$ROOT}"
OUT="$ROOT/assets/img/audiovisual"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"

# $1 original, $2 slug, $3 relación (ej. 4:5), $4 posición vertical del recorte (0-1), $5.. anchos
build() {
  local in="$SRC/$1" slug="$2" ratio="$3" pos="$4"; shift 4
  local rw="${ratio%%:*}" rh="${ratio##*:}"
  magick "$in" -auto-orient -colorspace sRGB -strip \
    -crop "%[fx:w]x%[fx:round(w*$rh/$rw)]+0+%[fx:round((h-w*$rh/$rw)*$pos)]" +repage \
    "$TMP/$slug.png"
  for w in "$@"; do
    magick "$TMP/$slug.png" -resize "${w}x" -unsharp 0x0.6+0.5+0 "$TMP/$slug-$w.png"
    cwebp -quiet -q 72 -m 6 -sharp_yuv "$TMP/$slug-$w.png" -o "$OUT/$slug-$w.webp"
  done
}

build DSC_0255.jpg backstage     16:9 0.55 1000 1600
build DSC_0026.jpg publicitaria  4:5  0.5  600 1000
build DSC_0037.jpg institucional 4:5  0.2  600 1000
build DSC_0150.jpg eventos       4:5  0.5  600 1000
build DSC_0042.jpg creativo      4:5  0.3  600 1000

du -h "$OUT"/*
