#!/usr/bin/env bash
# Genera el logo del nav y los favicons a partir de la imagen fuente del ojo.
#
# Requiere: ImageMagick (magick) y cwebp.
# Uso:      ./scripts/build-logo.sh ruta/a/logo-fuente.png
# La fuente (1254×1254, fondo crema) queda fuera del repo; solo se versionan los derivados.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="${1:?Uso: $0 logo-fuente.png}"
OUT="$ROOT/assets/img/logo"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"

# Círculo del ojo dentro de la fuente: centro (624.5, 606), radio ~446 px.
# Se recorta cuadrado y se enmascara con 2 px de margen para no arrastrar el fondo crema.
CX=624.5; CY=606; R=444; D=$((R * 2))
magick "$SRC" -crop "${D}x${D}+$(printf '%.0f' "$(echo "$CX - $R" | bc)")+$(printf '%.0f' "$(echo "$CY - $R" | bc)")" +repage \
  \( -size "${D}x${D}" xc:black -fill white -draw "circle $R,$R $R,1" \) \
  -alpha off -compose CopyOpacity -composite "$TMP/logo.png"

# Logo del nav (28 px CSS) y del cierre (hasta 112 px CSS): 1x/2x/3x
for s in 56 84 112 224 336; do
  magick "$TMP/logo.png" -filter Lanczos -resize "${s}x${s}" "$TMP/l$s.png"
  cwebp -quiet -q 92 -alpha_q 100 -m 6 "$TMP/l$s.png" -o "$OUT/logo-$s.webp"
done

# Favicons: PNG con transparencia, .ico multi-tamaño y apple-touch (fondo opaco)
for s in 32 48; do
  magick "$TMP/logo.png" -filter Lanczos -resize "${s}x${s}" -strip -define png:compression-level=9 "$ROOT/assets/icon-$s.png"
done
magick "$TMP/logo.png" -filter Lanczos -resize 152x152 -background "#F4EADE" -gravity center -extent 180x180 -alpha remove -alpha off \
  -strip -define png:compression-level=9 "$ROOT/assets/apple-touch-icon.png"
magick "$ROOT/assets/icon-32.png" "$ROOT/assets/icon-48.png" \( "$TMP/logo.png" -filter Lanczos -resize 16x16 \) -colors 256 "$ROOT/assets/favicon.ico"
