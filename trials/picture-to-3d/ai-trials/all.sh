#!/bin/zsh
# all.sh OUT.png glb=cut ...: paint all in parallel, then draw them round
cd ~/ghost-3d-tools; O=$PWD/$1; shift; J=()
for x in $@; do n=${x%%=*}; c=${x##*=}; J+=($PWD/out/glb/$n.glb $PWD/out/cuts/$c.png); ( ./venv/bin/python -W ignore scripts/paint.py out/shapes/a_$c.npz out/glb/$n.glb out/cuts/$c.png out/hue/${HUE:-b}_$c.npz 2>&1 | grep -E "colours:|time|laid|triangles,|Error|line" ) & done; wait
blender -b --factory-startup -P scripts/round.py -- $O $J 2>&1 | grep -E "INFO saved|Error|line"
