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

# Textura del ojo del hero (WebGL + respaldo CSS): el mismo círculo, centrado en un lienzo
# de 1000 px sobre el verde-negro de la mesa (#1B1C14), con radio 0,46 del lado: es el
# borde de la pintura que espera js/eye-gl.js (R_EDGE). Iris rígido hasta radio ~0,29.
EYE="$ROOT/assets/img/eye"
mkdir -p "$EYE"
magick "$TMP/logo.png" -filter Lanczos -resize 920x920 -background "#1B1C14" -gravity center -extent 1000x1000 -alpha remove -alpha off "$TMP/eye-1000.png"
magick "$TMP/eye-1000.png" -filter Lanczos -resize 600x600 "$TMP/eye-600.png"
for s in 600 1000; do
  magick "$TMP/eye-$s.png" -quality 86 -sampling-factor 4:4:4 "$EYE/eye-$s.jpg"
  cwebp -quiet -q 88 -m 6 "$TMP/eye-$s.png" -o "$EYE/eye-$s.webp"
done

# Imagen para compartir (og:image, 1200x630): el ojo centrado sobre el pergamino del sitio,
# con la misma sombra que en el hero. Centrado porque WhatsApp a veces la recorta en cuadrado.
magick -size 1200x630 xc:"#EFE6D3" \
  \( "$TMP/logo.png" -filter Lanczos -resize 500x500 -background none -gravity center -extent 640x640 \
     \( +clone -background "#1C1712" -shadow 55x22+0+26 \) +swap -background none -layers merge +repage \) \
  -gravity center -geometry +0+8 -compose over -composite \
  -strip -quality 82 -interlace Plane -sampling-factor 4:2:0 "$ROOT/assets/img/og-ojo.jpg"
