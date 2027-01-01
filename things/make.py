#!/usr/bin/env python3
"""Things from recipes: a model file (GLB) and a picture, in one of the looks. Needs Blender as a module (see GUIDE.md).

    python3 things/make.py chair --look toy
    python3 things/make.py all --look anime --picture
    python3 things/make.py my_bench.thing.json --look low --out my_things

With the Blender app instead of the module (model files only, no pictures, when it has no pillow):

    blender -b --factory-startup -P things/make.py -- chair --look toy
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from read import LOOKS, No, read  # noqa: E402

TEN = "chair table bed lamp shelf door fence well cottage shop".split()
OUTSIDE = "tree pine palm bush rock tent campfire boat snowman mushroom".split()     # made for places, but each stands alone too


def find(name):
    return Path(name) if name.endswith(".json") else HERE / f"{name}.thing.json"


def main(argv=None):
    ask = argparse.ArgumentParser(description="Build things from their recipes.")
    ask.add_argument("thing", nargs="+", help="a name (chair), a recipe file, or all")
    ask.add_argument("--look", choices=LOOKS, default="toy")
    ask.add_argument("--out", default="build/things")
    ask.add_argument("--colour", action="append", default=[], metavar="NAME=#RRGGBB", help="another colour for one of the recipe's names, such as roof=#3f6fa8; may be said several times")
    ask.add_argument("--picture", action="store_true", help="also save a picture (the pixel look is always a picture)")
    ask.add_argument("--sides", action="store_true", help="the picture shows four sides")
    ask.add_argument("--json", action="store_true", help="say what was built as one line of JSON (for tools)")
    ask.add_argument("--points", action="store_true", help="leave the colours on the points instead of in a small picture; Godot shows such a file white")
    ask.add_argument("--check", action="store_true", help="only read the recipe; Blender is not needed")
    want = ask.parse_args(argv)
    if want.check:
        try:
            for name in want.thing:
                read(json.loads(find(name).read_text(encoding="utf8")))
        except (No, OSError, ValueError) as wrong:
            print(wrong)
            return 1
        except Exception:  # words in places where numbers or lists belong
            print("This is not the shape of a thing recipe; read get_guide with kind object.")
            return 1
        return 0
    try:
        import bpy  # noqa: F401
    except ImportError:
        print("Blender is not here as a module: python3 -m pip install bpy==5.3.1 (Python 3.13). See things/GUIDE.md.")
        return 3
    import model
    import palette
    if want.picture or want.look == "pixel":
        import picture
    out = Path(want.out)
    out.mkdir(parents=True, exist_ok=True)
    for name in TEN if want.thing == ["all"] else want.thing:
        try:
            recipe = json.loads(find(name).read_text(encoding="utf8"))
            for one in want.colour:
                own, _, colour = one.partition("=")
                if own not in recipe["colours"]:
                    raise No(f"no colour is called {own}; they are {', '.join(recipe['colours'])}")
                recipe["colours"][own] = colour
            read(recipe)
            stem = f"{recipe.get('name', 'thing')}-{want.look}"
            flat = want.look == "pixel"                     # pixel art is a picture, not a model
            facts = model.run(recipe, want.look, "" if flat else str(out / f"{stem}.glb"))
            if not flat and not want.points:
                palette.into_picture(out / f"{stem}.glb")
            if flat or want.picture:
                import bpy
                whole = next(o for o in bpy.context.scene.objects if o.type == "MESH")
                seen = picture.four_sides if want.sides else picture.draw
                seen(whole, want.look, str(out / f"{stem}.png"), side=recipe.get("face", [0, 0, 0, 0])[3])
        except (No, OSError, ValueError) as wrong:
            print(f"{name}: {wrong}")
            return 1
        if want.json:
            print("FACTS " + json.dumps(facts))
            continue
        print(f"{stem}: {facts['triangles']} triangles, {' '.join(facts['notes']) or 'nothing floats, no holes, on the floor'}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else None))
