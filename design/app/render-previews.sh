#!/usr/bin/env bash
# Regenerates previews/*.png from the .dc.html sources, at 2x, with headless Google Chrome.
# The viewer must be served first, for example:
#   python3 -m http.server 4175 --bind 127.0.0.1 --directory design/app
# Usage: design/app/render-previews.sh [BASE_URL] [FOLDER...]
#   BASE_URL defaults to http://127.0.0.1:4175; FOLDER defaults to "wireframes reference hifi".
#   Example, only the hi-fi screens: design/app/render-previews.sh http://127.0.0.1:4175 hifi
set -euo pipefail
cd "$(dirname "$0")"

BASE="${1:-http://127.0.0.1:4175}"
shift || true
if [ $# -gt 0 ]; then FOLDERS=("$@"); else FOLDERS=(wireframes reference hifi); fi
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PROFILE="$(mktemp -d)"
trap 'rm -rf "$PROFILE"' EXIT
mkdir -p previews

for folder in "${FOLDERS[@]}"; do for src in "$folder"/*.dc.html; do
  name="$(basename "$src" .dc.html)"
  size="$(python3 -I -c '
import json, re, sys
text = open(sys.argv[1], encoding="utf-8").read()
props = json.loads(re.search(r"data-props=\x27([^\x27]*)\x27", text).group(1).replace("&amp;", "&"))
p = props.get("$preview", {"width": 390, "height": 844})
print("%d,%d" % (p["width"], p["height"]))
' "$src")"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --no-first-run \
    --user-data-dir="$PROFILE" --force-device-scale-factor=2 --window-size="$size" \
    --virtual-time-budget=8000 --screenshot="previews/$name.png" \
    "$BASE/index.html?s=${src%.dc.html}&bare=1" >/dev/null 2>&1
  echo "previews/$name.png ($size)"
done; done
