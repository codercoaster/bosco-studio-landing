#!/usr/bin/env bash
# Descarga los mockups del portfolio desde el sitio anterior (mundo-freelance.com)
# y genera versiones optimizadas en assets/img/work/.
#
# Requiere: curl, ImageMagick (magick) y cwebp.
# Uso:      ./scripts/fetch-portfolio.sh [carpeta_temporal]
# Las descargas originales quedan en la carpeta temporal, nunca en el repo.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="${1:-$(mktemp -d)}"
OUT="$ROOT/assets/img/work"
BASE="https://www.mundo-freelance.com/wp-content/uploads"
UA="Mozilla/5.0 (portfolio-fetch)"

mkdir -p "$SRC" "$OUT"

# ruta-en-uploads:slug-del-sitio:ancho
FILES="
2020/05/Mockup-Saladita.png:tienda-saladita:900
2020/05/Mockup-Hache.png:tienda-hache:900
2020/05/Mockup-Wild.png:tienda-wild:900
2020/05/Mockup-Nutricion.png:tienda-nutricion:900
2020/05/Mockup-Colorin.png:tienda-colorin:900
2020/05/Mockup-Gac.png:tienda-gac:900
2020/05/Mockup-Aim.png:tienda-aim:900
2020/05/celular-KARIS.png:redes-karis:600
2020/05/celular-MONKEYS.png:redes-monkeys:600
2020/05/celular-HARM.png:redes-harm:600
2020/05/celular-MUSIC.png:redes-music:600
2020/03/inagua-celu.png:inagua:600
"

for row in $FILES; do
  path="${row%%:*}"; rest="${row#*:}"; slug="${rest%%:*}"; width="${rest##*:}"
  file="$SRC/$(basename "$path")"
  if [[ ! -f "$file" ]]; then
    echo "↓ $path"
    curl -sfL -A "$UA" "$BASE/$path" -o "$file"
  fi
  # PNG con transparencia → WebP con alfa + PNG de respaldo reducido
  magick "$file" -resize "${width}x>" -strip "$SRC/$slug.png"
  cwebp -quiet -q 80 -alpha_q 90 "$SRC/$slug.png" -o "$OUT/$slug.webp"
  magick "$SRC/$slug.png" -define png:compression-level=9 -colors 256 "$OUT/$slug.png"
  echo "✓ $slug ($(magick identify -format '%wx%h' "$OUT/$slug.png"))"
done
