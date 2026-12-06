#!/bin/sh
# Render each Komodo card in cards.html to a 2x PNG with headless Chrome.
# Usage: sh brand/render.sh   (writes every card to brand/out/, then writes the README banner at 1x to brand/banner.png)
# Needs Google Chrome; set CHROME to its binary if it is not at the macOS default path.
set -e
cd "$(dirname "$0")"
mkdir -p out
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
for spec in banner:1280x640 price:900x260 approve:900x260 tests:900x260 portrait:1080x1350; do
  id=${spec%%:*}; size=${spec#*:}; w=${size%x*}; h=${size#*x}
  rm -f "out/$id.png"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 \
    --default-background-color=00000000 --virtual-time-budget=8000 \
    --window-size="$w,$h" --screenshot="out/$id.png" "file://$PWD/cards.html?card=$id" >/dev/null 2>&1 || true   # Chrome can exit non-zero on teardown after writing
  [ -s "out/$id.png" ] || { echo "render failed: $id" >&2; exit 1; }
  echo "out/$id.png ${w}x${h} @2x"
done
# README + GitHub social preview: exactly 1280x640 and under GitHub's 1 MB limit (the 2x file is ~3.5 MB of grain)
sips -Z 1280 out/banner.png --out banner.png >/dev/null
echo "banner.png 1280x640 $(wc -c < banner.png | tr -d ' ') bytes (README + social preview)"
