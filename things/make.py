#!/usr/bin/env python3
"""Things from recipes: a model file (GLB) and a picture, in one of the looks. Needs Blender as a module (see GUIDE.md).

    python3 things/make.py chair --look toy
    python3 things/make.py all --look anime --picture
    python3 things/make.py my_bench.thing.json --look low --out my_things
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from read import LOOKS, No, read  # noqa: E402

TEN = "chair table bed lamp shelf door fence well cottage shop".split()


def find(name):
    return Path(name) if name.endswith(".json") else HERE / f"{name}.thing.json"


def main(argv=None):
    ask = argparse.ArgumentParser(description="Build things from their recipes.")
    ask.add_argument("thing", nargs="+", help="a name (chair), a recipe file, or all")
    ask.add_argument("--look", choices=LOOKS, default="toy")
    ask.add_argument("--out", default="build/things")
    ask.add_argument("--picture", action="store_true", help="also save a picture (the pixel look is always a picture)")
    want = ask.parse_args(argv)
    try:
        import bpy  # noqa: F401
    except ImportError:
        print("Blender is not here as a module: python3 -m pip install bpy==5.3.1 (Python 3.13). See things/GUIDE.md.")
        return 1
    import model
    import picture
    out = Path(want.out)
    out.mkdir(parents=True, exist_ok=True)
    for name in TEN if want.thing == ["all"] else want.thing:
        try:
            recipe = json.loads(find(name).read_text(encoding="utf8"))
            read(recipe)
            stem = f"{recipe.get('name', 'thing')}-{want.look}"
            flat = want.look == "pixel"                     # pixel art is a picture, not a model
            facts = model.run(recipe, want.look, "" if flat else str(out / f"{stem}.glb"))
            if flat or want.picture:
                import bpy
                whole = next(o for o in bpy.context.scene.objects if o.type == "MESH")
                picture.draw(whole, want.look, str(out / f"{stem}.png"), side=recipe.get("face", [0, 0, 0, 0])[3])
        except (No, OSError, ValueError) as wrong:
            print(f"{name}: {wrong}")
            return 1
        print(f"{stem}: {facts['triangles']} triangles, {' '.join(facts['notes']) or 'nothing floats, no holes, on the floor'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
