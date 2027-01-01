#!/usr/bin/env python3
"""Writes what site/things.html shows into site/things/: a picture of every thing in every look, and the model files a visitor can turn and save.

    python3 things/page.py            run it again after changing a recipe or a look
    LOOKS="clay felt" python3 things/page.py      only these looks
"""
import json
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "site" / "things"
sys.path.insert(0, str(HERE))

from make import TEN, find  # noqa: E402
from read import LOOKS, read  # noqa: E402

MODELS = LOOKS                            # every look turns on the page and saves as a model file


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
            model.run(recipe, look, str(OUT / f"{name}-{look}.glb") if look in MODELS else "")
            whole = next(o for o in bpy.context.scene.objects if o.type == "MESH")
            png = OUT / f"{name}-{look}.png"
            picture.draw(whole, look, str(png), side=recipe.get("face", [0, 0, 0, 0])[3])
            with Image.open(png) as drawn:
                drawn.save(png.with_suffix(".webp"), quality=86)
            png.unlink()
            print(name, look, flush=True)
    (OUT / "list.json").write_text(json.dumps({"things": TEN, "looks": list(LOOKS), "models": list(MODELS), "turn": turns}) + "\n", encoding="utf8")


if __name__ == "__main__":
    main(sys.argv[1:])
