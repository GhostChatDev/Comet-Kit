#!/usr/bin/env python3
"""Writes what site/things.html shows into site/things/: a picture of every thing in every look, and the model files a visitor can turn and save.

    python3 things/page.py            run it again after changing a recipe or a look
    blender -b --factory-startup -P things/page.py -- --models      only the model files, with the plain Blender app
    LOOKS="clay felt" python3 things/page.py      only these looks
"""
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "site" / "things"
sys.path.insert(0, str(HERE))

from make import OUTSIDE, TEN, find  # noqa: E402
from read import LOOKS, read  # noqa: E402

MODELS = LOOKS                            # every look turns on the page and saves as a model file
OWN = ("toy", "low")                      # the looks the Create page can recolour: each point has the number of its colour


def models(names=None):
    """The model files: the ten things in every look, what stands outside in the two light ones, and the six places in low poly."""
    import model
    import place
    for name in names or TEN + OUTSIDE:
        recipe = json.loads(find(name).read_text(encoding="utf8"))
        for look in MODELS if name in TEN else OWN:
            facts = model.run(recipe, look, str(OUT / f"{name}-{look}.glb"), own=look in OWN)
            print(name, look, facts["triangles"], *facts["notes"], flush=True)
    for file in [] if names else [HERE / "farm.place.json", *sorted((HERE / "samples").glob("*.place.json"))]:
        with tempfile.TemporaryDirectory() as tmp:
            place.main([str(file), "--look", "low", "--model", "--points", "--out", tmp])
            shutil.move(next(Path(tmp).glob("*.glb")), OUT / f"place-{file.name.split('.')[0]}-low.glb")


def main(names=None):
    import bpy
    from PIL import Image

    import model
    import picture
    OUT.mkdir(parents=True, exist_ok=True)
    turns = {n: json.loads(find(n).read_text(encoding="utf8")).get("face", [0, 0, 0, 0])[3] for n in TEN}      # which way each one faces
    for name in names or TEN:
        recipe = json.loads(find(name).read_text(encoding="utf8"))
        read(recipe)
        for look in [k for k in LOOKS if k in os.environ.get("LOOKS", " ".join(LOOKS)).split()]:
            model.run(recipe, look)
            whole = next(o for o in bpy.context.scene.objects if o.type == "MESH")
            png = OUT / f"{name}-{look}.png"
            picture.draw(whole, look, str(png), side=recipe.get("face", [0, 0, 0, 0])[3])
            with Image.open(png) as drawn:
                drawn.save(png.with_suffix(".webp"), quality=86)
            png.unlink()
            print(name, look, flush=True)
    (OUT / "list.json").write_text(json.dumps({"things": TEN, "looks": list(LOOKS), "models": list(MODELS), "turn": turns}) + "\n", encoding="utf8")


if __name__ == "__main__":
    words = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    models([w for w in words if w != "--models"])
    if "--models" not in words:              # the pictures need pillow; the plain Blender app has none
        main(words)
