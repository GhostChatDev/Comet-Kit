#!/usr/bin/env python3
"""A place from a recipe: ground with hills, water and a path, things standing on it. Saves a GLB and a wide background picture.

    python3 things/place.py things/farm.place.json --look toy
"""
import argparse
import json
import math
import random
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from place_read import LOOKS, MOODS, read_place  # noqa: E402
from read import No  # noqa: E402

TALL = 1.8                       # metres in one hero height, as model.py makes things
STEP = 0.25                      # ground squares, in hero heights


def main(argv=None):
    ask = argparse.ArgumentParser(description="Build a place from its recipe.")
    ask.add_argument("place")
    ask.add_argument("--look", choices=LOOKS, default="toy")
    ask.add_argument("--mood", choices=MOODS, help="instead of the recipe's own")
    ask.add_argument("--out", default="build/places")
    ask.add_argument("--json", action="store_true")
    ask.add_argument("--model", action="store_true", help="only the model file, no picture (the plain Blender app has no pillow)")
    ask.add_argument("--points", action="store_true", help="leave the colours on the points instead of in a small picture; Godot shows such a file white")
    ask.add_argument("--check", action="store_true", help="only read the recipe; Blender is not needed")
    want = ask.parse_args(argv)
    try:
        place = read_place(json.loads(Path(want.place).read_text(encoding="utf8")))
        if want.mood:
            place["mood"] = want.mood
    except (No, OSError, ValueError) as wrong:
        print(wrong)
        return 1
    except Exception:  # words in places where numbers or lists belong
        print("This is not the shape of a place recipe; read get_guide with kind place.")
        return 1
    if want.check:
        return 0
    try:
        import bpy  # noqa: F401
    except ImportError:
        print("Blender is not here as a module: python3 -m pip install bpy==5.3.1 (Python 3.13). See things/PLACES.md.")
        return 3
    import palette
    import stage
    out = Path(want.out)
    out.mkdir(parents=True, exist_ok=True)
    stem = f"{place['name']}-{want.look}" + (f"-{want.mood}" if want.mood else "")
    with tempfile.TemporaryDirectory() as tmp:
        facts = stage.build(place, want.look, Path(tmp), out / f"{stem}.glb", None if want.model else out / f"{stem}.png")
    if not want.points:
        palette.into_picture(out / f"{stem}.glb")
    print("FACTS " + json.dumps(facts) if want.json else f"{stem}: {facts['things']} things, {facts['triangles']} triangles")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else None))
