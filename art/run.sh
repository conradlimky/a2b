#!/bin/sh
# Rebuild the app's 3D models: sh art/run.sh [case goods city]
cd "$(dirname "$0")" && mkdir -p ../public/models
for n in ${@:-case goods city}; do /Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python $n.py -- "$PWD/../public/models" 2>&1 | grep -E "SHIP|^\[|Error|error|line " ; done
