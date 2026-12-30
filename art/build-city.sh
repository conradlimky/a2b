#!/bin/sh
# Build one city's landmarks: sh art/build-city.sh tokyo  →  public/models/cities/tokyo.glb
# Add --preview for a picture of every part too: tmp/citypacks/preview/tokyo.png (art/preview.py)
# Only one Blender runs at a time on this machine: a second call waits for the first.
cd "$(dirname "$0")" || exit 1
[ -f "cities/$1.py" ] || { echo "no art/cities/$1.py"; exit 2; }
mkdir -p ../public/models/cities ../tmp/citypacks/preview
PRE=""; [ "$2" = "--preview" ] && PRE="--python preview.py"
LOCK=../tmp/citypacks/blender.lock
until mkdir "$LOCK" 2>/dev/null; do
  # a lock left by a job that died more than 10 minutes ago
  [ -n "$(find "$LOCK" -maxdepth 0 -mmin +10 2>/dev/null)" ] && rmdir "$LOCK" 2>/dev/null
  sleep 3
done
trap 'rmdir "$LOCK" 2>/dev/null' EXIT INT TERM
OUT=$(A2B_PREVIEW="$PWD/../tmp/citypacks/preview/$1.png" /Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python "cities/$1.py" $PRE -- "$PWD/../public/models" 2>&1)
echo "$OUT" | grep -E "SHIP|PREVIEW|^\[|Error|error|line "
echo "$OUT" | grep -q "SHIP" || { echo "FAILED: no file shipped"; exit 1; }
ls -l "../public/models/cities/$1.glb" | awk '{ printf "%s %.0f KB\n", $NF, $5 / 1024 }'
