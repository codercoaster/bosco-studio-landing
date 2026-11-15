#!/usr/bin/env bash
# Genera las imágenes optimizadas del sitio a partir de la
# "Mesa de los Pecados Capitales" de El Bosco (dominio público, Wikimedia Commons).
#
# Requiere: curl, python3, ImageMagick (magick) y cwebp.
# Uso:      ./scripts/build-images.sh [carpeta_temporal]
# Las descargas originales quedan en la carpeta temporal, nunca en el repo.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="${1:-$(mktemp -d)}"
OUT="$ROOT/assets/img"
UA="image-fetch/1.0"
API="https://commons.wikimedia.org/w/api.php"

mkdir -p "$SRC" "$OUT/sins"

thumb_url() { # $1 = título del archivo, $2 = ancho
  curl -s -A "$UA" -G "$API" --data-urlencode "titles=$1" \
    --data "action=query&prop=imageinfo&iiprop=url&iiurlwidth=$2&format=json" |
    python3 -c "import json,sys;p=list(json.load(sys.stdin)['query']['pages'].values())[0];print(p['imageinfo'][0]['thumburl'])"
}

# nombre-en-latín:slug-del-sitio
SINS="Accidia:pereza Superbia:vanidad Gula:gula Avaricia:avaricia Invidia:envidia Ira:ira Luxuria:lujuria"

for pair in $SINS; do
  latin="${pair%%:*}"; slug="${pair##*:}"
  file="$SRC/$latin.jpg"
  if [[ ! -f "$file" ]]; then
    curl -s -A "$UA" -o "$file" "$(thumb_url "File:Jheronimus Bosch Table of the Mortal Sins ($latin).jpg" 1200)"
    sleep 1
  fi
  # Recorte cuadrado centrado, 440px (los originales tienen ~450-830px de ancho).
  magick "$file" -gravity center -crop "%[fx:min(w,h)]x%[fx:min(w,h)]+0+0" +repage \
    -resize 440x440 -strip -colorspace sRGB "$SRC/$slug.png"
  cwebp -quiet -q 70 -m 6 "$SRC/$slug.png" -o "$OUT/sins/$slug.webp"
  magick "$SRC/$slug.png" -quality 72 -interlace Plane -sampling-factor 4:2:0 "$OUT/sins/$slug.jpg"
done

# Imagen para compartir en redes (1200x630), recortada del círculo central de la mesa.
TABLE="$SRC/table.jpg"
if [[ ! -f "$TABLE" ]]; then
  curl -s -A "$UA" -o "$TABLE" \
    "$(thumb_url "File:Hieronymus Bosch- The Seven Deadly Sins and the Four Last Things.JPG" 1920)"
fi
magick "$TABLE" -resize 1920x -gravity center -crop 1200x630+0+0 +repage -strip \
  -quality 60 -interlace Plane -sampling-factor 4:2:0 "$OUT/og.jpg"

# Rueda de los pecados para el ojo del hero, desde el original (2863x2441).
# La rueda está centrada en (1422, 1220) con radio ~880 px; el medallón central
# queda en el centro exacto del recorte y mide ~13,6% del ancho (la pupila lo tapa).
FULL="$SRC/table-full.jpg"
if [[ ! -f "$FULL" ]]; then
  full_url=$(curl -s -A "$UA" -G "$API" \
    --data-urlencode "titles=File:Hieronymus Bosch- The Seven Deadly Sins and the Four Last Things.JPG" \
    --data "action=query&prop=imageinfo&iiprop=url&format=json" |
    python3 -c "import json,sys;print(list(json.load(sys.stdin)['query']['pages'].values())[0]['imageinfo'][0]['url'])")
  curl -s -A "$UA" -o "$FULL" "$full_url"
fi
mkdir -p "$OUT/eye"
magick "$FULL" -crop 1770x1770+537+335 +repage -strip -colorspace sRGB "$SRC/wheel.png"

# El medallón central (centro 884,881; radio ~120) pasa a ser el iris del ojo:
# se tapa la figura con una textura armada con el propio azul lapislázuli del
# cuadro (dos parches lisos a cada lado de la figura, en mosaico espejado).
magick "$SRC/wheel.png" -crop 40x80+780+840 +repage "$SRC/lapis-l.png"
magick "$SRC/wheel.png" -crop 35x80+955+838 +repage -flop "$SRC/lapis-r.png"
magick "$SRC/lapis-l.png" "$SRC/lapis-r.png" +append \
  -define distort:viewport=260x260 -virtual-pixel mirror -distort SRT 0 +repage \
  \( +clone -rotate 90 \) -compose blend -define compose:args=50 -composite \
  -blur 0x1.4 -attenuate .3 +noise Gaussian \
  \( -size 260x260 radial-gradient:"gray(100%)-gray(60%)" \) -compose multiply -composite \
  \( -size 260x260 xc:black -fill white -draw "circle 130,130 251,130" -blur 0x1.6 \) \
  -alpha off -compose CopyOpacity -composite "$SRC/iris.png"
magick "$SRC/wheel.png" "$SRC/iris.png" -geometry +754+751 -compose over -composite "$SRC/wheel.png"
for size in 600 1000; do
  magick "$SRC/wheel.png" -resize ${size}x${size} "$SRC/wheel-$size.png"
  cwebp -quiet -q 66 -m 6 "$SRC/wheel-$size.png" -o "$OUT/eye/wheel-$size.webp"
  magick "$SRC/wheel-$size.png" -quality 70 -interlace Plane -sampling-factor 4:2:0 "$OUT/eye/wheel-$size.jpg"
done

du -h "$OUT"/sins/* "$OUT"/eye/* "$OUT/og.jpg"
